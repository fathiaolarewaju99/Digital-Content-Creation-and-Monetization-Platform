;; Content Registry Contract
;; Manages digital content registration, ownership, and metadata

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-CONTENT-NOT-FOUND (err u101))
(define-constant ERR-ALREADY-EXISTS (err u104))
(define-constant ERR-INVALID-INPUT (err u108))

;; Data variables
(define-data-var next-content-id uint u1)
(define-data-var contract-owner principal tx-sender)

;; Content data structure
(define-map content-registry
  { content-id: uint }
  {
    creator: principal,
    title: (string-ascii 100),
    description: (string-ascii 500),
    content-hash: (buff 32),
    created-at: uint,
    royalty-rate: uint,
    price: uint,
    is-active: bool,
    license-type: (string-ascii 50)
  }
)

;; Content ownership mapping
(define-map content-ownership
  { content-id: uint }
  { owner: principal, transferred-at: (optional uint) }
)

;; Creator content count
(define-map creator-stats
  { creator: principal }
  { total-content: uint, active-content: uint }
)

;; Content hash to ID mapping (prevents duplicate content)
(define-map content-hash-registry
  { content-hash: (buff 32) }
  { content-id: uint, creator: principal }
)

;; Register new digital content
(define-public (register-content
  (title (string-ascii 100))
  (description (string-ascii 500))
  (content-hash (buff 32))
  (royalty-rate uint)
  (price uint)
  (license-type (string-ascii 50)))
  (let
    (
      (content-id (var-get next-content-id))
      (creator tx-sender)
      (current-block-height block-height)
    )
    ;; Validate inputs
    (asserts! (> (len title) u0) ERR-INVALID-INPUT)
    (asserts! (> (len description) u0) ERR-INVALID-INPUT)
    (asserts! (> (len content-hash) u0) ERR-INVALID-INPUT)
    (asserts! (<= royalty-rate u10000) ERR-INVALID-INPUT) ;; Max 100% (10000 basis points)
    (asserts! (> (len license-type) u0) ERR-INVALID-INPUT)

    ;; Check if content hash already exists
    (asserts! (is-none (map-get? content-hash-registry { content-hash: content-hash })) ERR-ALREADY-EXISTS)

    ;; Register content
    (map-set content-registry
      { content-id: content-id }
      {
        creator: creator,
        title: title,
        description: description,
        content-hash: content-hash,
        created-at: current-block-height,
        royalty-rate: royalty-rate,
        price: price,
        is-active: true,
        license-type: license-type
      }
    )

    ;; Set ownership
    (map-set content-ownership
      { content-id: content-id }
      { owner: creator, transferred-at: none }
    )

    ;; Register content hash
    (map-set content-hash-registry
      { content-hash: content-hash }
      { content-id: content-id, creator: creator }
    )

    ;; Update creator stats
    (update-creator-stats creator true)

    ;; Increment next content ID
    (var-set next-content-id (+ content-id u1))

    (ok content-id)
  )
)

;; Transfer content ownership
(define-public (transfer-ownership (content-id uint) (new-owner principal))
  (let
    (
      (content-info (unwrap! (map-get? content-registry { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (ownership-info (unwrap! (map-get? content-ownership { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (current-owner (get owner ownership-info))
    )
    ;; Only current owner can transfer
    (asserts! (is-eq tx-sender current-owner) ERR-NOT-AUTHORIZED)

    ;; Update ownership
    (map-set content-ownership
      { content-id: content-id }
      { owner: new-owner, transferred-at: (some block-height) }
    )

    (ok true)
  )
)

;; Update content metadata (only by owner)
(define-public (update-content-metadata
  (content-id uint)
  (title (string-ascii 100))
  (description (string-ascii 500))
  (price uint)
  (license-type (string-ascii 50)))
  (let
    (
      (content-info (unwrap! (map-get? content-registry { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (ownership-info (unwrap! (map-get? content-ownership { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (current-owner (get owner ownership-info))
    )
    ;; Only owner can update
    (asserts! (is-eq tx-sender current-owner) ERR-NOT-AUTHORIZED)

    ;; Validate inputs
    (asserts! (> (len title) u0) ERR-INVALID-INPUT)
    (asserts! (> (len description) u0) ERR-INVALID-INPUT)
    (asserts! (> (len license-type) u0) ERR-INVALID-INPUT)

    ;; Update content
    (map-set content-registry
      { content-id: content-id }
      (merge content-info {
        title: title,
        description: description,
        price: price,
        license-type: license-type
      })
    )

    (ok true)
  )
)

;; Deactivate content (only by owner)
(define-public (deactivate-content (content-id uint))
  (let
    (
      (content-info (unwrap! (map-get? content-registry { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (ownership-info (unwrap! (map-get? content-ownership { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (current-owner (get owner ownership-info))
      (creator (get creator content-info))
    )
    ;; Only owner can deactivate
    (asserts! (is-eq tx-sender current-owner) ERR-NOT-AUTHORIZED)

    ;; Update content status
    (map-set content-registry
      { content-id: content-id }
      (merge content-info { is-active: false })
    )

    ;; Update creator stats
    (update-creator-stats creator false)

    (ok true)
  )
)

;; Reactivate content (only by owner)
(define-public (reactivate-content (content-id uint))
  (let
    (
      (content-info (unwrap! (map-get? content-registry { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (ownership-info (unwrap! (map-get? content-ownership { content-id: content-id }) ERR-CONTENT-NOT-FOUND))
      (current-owner (get owner ownership-info))
      (creator (get creator content-info))
    )
    ;; Only owner can reactivate
    (asserts! (is-eq tx-sender current-owner) ERR-NOT-AUTHORIZED)

    ;; Update content status
    (map-set content-registry
      { content-id: content-id }
      (merge content-info { is-active: true })
    )

    ;; Update creator stats
    (update-creator-stats creator true)

    (ok true)
  )
)

;; Helper function to update creator stats
(define-private (update-creator-stats (creator principal) (is-activation bool))
  (let
    (
      (current-stats (default-to { total-content: u0, active-content: u0 }
                                 (map-get? creator-stats { creator: creator })))
      (total-content (get total-content current-stats))
      (active-content (get active-content current-stats))
    )
    (map-set creator-stats
      { creator: creator }
      {
        total-content: (+ total-content u1),
        active-content: (if is-activation (+ active-content u1) active-content)
      }
    )
  )
)

;; Read-only functions

;; Get content information
(define-read-only (get-content-info (content-id uint))
  (map-get? content-registry { content-id: content-id })
)

;; Get content ownership information
(define-read-only (get-content-ownership (content-id uint))
  (map-get? content-ownership { content-id: content-id })
)

;; Verify content ownership
(define-read-only (verify-ownership (content-id uint) (claimed-owner principal))
  (match (map-get? content-ownership { content-id: content-id })
    ownership-info (is-eq (get owner ownership-info) claimed-owner)
    false
  )
)

;; Get content by hash
(define-read-only (get-content-by-hash (content-hash (buff 32)))
  (map-get? content-hash-registry { content-hash: content-hash })
)

;; Get creator statistics
(define-read-only (get-creator-stats (creator principal))
  (map-get? creator-stats { creator: creator })
)

;; Check if content exists and is active
(define-read-only (is-content-active (content-id uint))
  (match (map-get? content-registry { content-id: content-id })
    content-info (get is-active content-info)
    false
  )
)

;; Get next content ID
(define-read-only (get-next-content-id)
  (var-get next-content-id)
)

;; Get contract owner
(define-read-only (get-contract-owner)
  (var-get contract-owner)
)

;; Verify content authenticity by hash
(define-read-only (verify-content-authenticity (content-id uint) (provided-hash (buff 32)))
  (match (map-get? content-registry { content-id: content-id })
    content-info (is-eq (get content-hash content-info) provided-hash)
    false
  )
)

;; Get content creation timestamp
(define-read-only (get-content-creation-time (content-id uint))
  (match (map-get? content-registry { content-id: content-id })
    content-info (some (get created-at content-info))
    none
  )
)

;; Check if user is content creator
(define-read-only (is-content-creator (content-id uint) (user principal))
  (match (map-get? content-registry { content-id: content-id })
    content-info (is-eq (get creator content-info) user)
    false
  )
)
