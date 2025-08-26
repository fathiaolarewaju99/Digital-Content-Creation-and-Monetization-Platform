import { describe, it, expect, beforeEach } from "vitest"

describe("Content Registry Contract", () => {
  let contentRegistry
  const mockTxSender = "SP1HTBVD3JG9C05J7HBJTHGR0GGW7KXW28M5JS8QE"
  const mockContentHash = "0x1234567890abcdef1234567890abcdef12345678"
  
  beforeEach(() => {
    // Mock contract initialization
    contentRegistry = {
      nextContentId: 1,
      contentRegistry: new Map(),
      contentOwnership: new Map(),
      creatorStats: new Map(),
      contentHashRegistry: new Map(),
    }
  })
  
  describe("Content Registration", () => {
    it("should register new content successfully", () => {
      const title = "Test Digital Art"
      const description = "A beautiful piece of digital art"
      const royaltyRate = 500 // 5%
      const price = 1000000 // 1 STX
      const licenseType = "commercial"
      
      const result = registerContent(
          contentRegistry,
          mockTxSender,
          title,
          description,
          mockContentHash,
          royaltyRate,
          price,
          licenseType,
      )
      
      expect(result.success).toBe(true)
      expect(result.contentId).toBe(1)
      expect(contentRegistry.contentRegistry.has(1)).toBe(true)
      
      const contentInfo = contentRegistry.contentRegistry.get(1)
      expect(contentInfo.creator).toBe(mockTxSender)
      expect(contentInfo.title).toBe(title)
      expect(contentInfo.isActive).toBe(true)
    })
    
    it("should prevent duplicate content hash registration", () => {
      // Register first content
      registerContent(
          contentRegistry,
          mockTxSender,
          "First Content",
          "Description",
          mockContentHash,
          500,
          1000000,
          "commercial",
      )
      
      // Try to register with same hash
      const result = registerContent(
          contentRegistry,
          "SP2DIFFERENT",
          "Second Content",
          "Different Description",
          mockContentHash,
          600,
          2000000,
          "personal",
      )
      
      expect(result.success).toBe(false)
      expect(result.error).toBe("ERR-ALREADY-EXISTS")
    })
    
    it("should update creator statistics correctly", () => {
      registerContent(
          contentRegistry,
          mockTxSender,
          "Content 1",
          "Description 1",
          "0xhash1",
          500,
          1000000,
          "commercial",
      )
      
      registerContent(contentRegistry, mockTxSender, "Content 2", "Description 2", "0xhash2", 600, 2000000, "personal")
      
      const stats = contentRegistry.creatorStats.get(mockTxSender)
      expect(stats.totalContent).toBe(2)
      expect(stats.activeContent).toBe(2)
    })
  })
  
  describe("Ownership Management", () => {
    beforeEach(() => {
      registerContent(
          contentRegistry,
          mockTxSender,
          "Test Content",
          "Description",
          mockContentHash,
          500,
          1000000,
          "commercial",
      )
    })
    
    it("should transfer ownership successfully", () => {
      const newOwner = "SP2NEWOWNER"
      const result = transferOwnership(contentRegistry, mockTxSender, 1, newOwner)
      
      expect(result.success).toBe(true)
      
      const ownership = contentRegistry.contentOwnership.get(1)
      expect(ownership.owner).toBe(newOwner)
      expect(ownership.transferredAt).toBeDefined()
    })
    
    it("should reject unauthorized ownership transfer", () => {
      const unauthorizedUser = "SP2UNAUTHORIZED"
      const newOwner = "SP2NEWOWNER"
      
      const result = transferOwnership(contentRegistry, unauthorizedUser, 1, newOwner)
      
      expect(result.success).toBe(false)
      expect(result.error).toBe("ERR-NOT-AUTHORIZED")
    })
    
    it("should verify ownership correctly", () => {
      const isOwner = verifyOwnership(contentRegistry, 1, mockTxSender)
      const isNotOwner = verifyOwnership(contentRegistry, 1, "SP2NOTOWNER")
      
      expect(isOwner).toBe(true)
      expect(isNotOwner).toBe(false)
    })
  })
  
  describe("Content Metadata Updates", () => {
    beforeEach(() => {
      registerContent(
          contentRegistry,
          mockTxSender,
          "Original Title",
          "Original Description",
          mockContentHash,
          500,
          1000000,
          "commercial",
      )
    })
    
    it("should update metadata successfully by owner", () => {
      const newTitle = "Updated Title"
      const newDescription = "Updated Description"
      const newPrice = 2000000
      const newLicenseType = "personal"
      
      const result = updateContentMetadata(
          contentRegistry,
          mockTxSender,
          1,
          newTitle,
          newDescription,
          newPrice,
          newLicenseType,
      )
      
      expect(result.success).toBe(true)
      
      const content = contentRegistry.contentRegistry.get(1)
      expect(content.title).toBe(newTitle)
      expect(content.description).toBe(newDescription)
      expect(content.price).toBe(newPrice)
      expect(content.licenseType).toBe(newLicenseType)
    })
    
    it("should reject metadata update by non-owner", () => {
      const result = updateContentMetadata(
          contentRegistry,
          "SP2NOTOWNER",
          1,
          "Hacked Title",
          "Hacked Description",
          999,
          "hacked",
      )
      
      expect(result.success).toBe(false)
      expect(result.error).toBe("ERR-NOT-AUTHORIZED")
    })
  })
  
  describe("Content Activation/Deactivation", () => {
    beforeEach(() => {
      registerContent(
          contentRegistry,
          mockTxSender,
          "Test Content",
          "Description",
          mockContentHash,
          500,
          1000000,
          "commercial",
      )
    })
    
    it("should deactivate content successfully", () => {
      const result = deactivateContent(contentRegistry, mockTxSender, 1)
      
      expect(result.success).toBe(true)
      
      const content = contentRegistry.contentRegistry.get(1)
      expect(content.isActive).toBe(false)
    })
    
    it("should reactivate content successfully", () => {
      deactivateContent(contentRegistry, mockTxSender, 1)
      const result = reactivateContent(contentRegistry, mockTxSender, 1)
      
      expect(result.success).toBe(true)
      
      const content = contentRegistry.contentRegistry.get(1)
      expect(content.isActive).toBe(true)
    })
  })
  
  describe("Security Tests", () => {
    it("should handle overflow in royalty rates", () => {
      const result = registerContent(
          contentRegistry,
          mockTxSender,
          "Test",
          "Description",
          mockContentHash,
          4294967295, // Max uint32
          1000000,
          "commercial",
      )
      
      expect(result.success).toBe(false)
      expect(result.error).toBe("ERR-INVALID-INPUT")
    })
    
    it("should prevent content ID manipulation", () => {
      // Try to access non-existent content
      const result = transferOwnership(contentRegistry, mockTxSender, 999, "SP2NEWOWNER")
      
      expect(result.success).toBe(false)
      expect(result.error).toBe("ERR-CONTENT-NOT-FOUND")
    })
  })
})

// Mock implementation functions
function registerContent(registry, sender, title, description, hash, royaltyRate, price, licenseType) {
  // Input validation
  if (!title || title.length === 0) return { success: false, error: "ERR-INVALID-INPUT" }
  if (!description || description.length === 0) return { success: false, error: "ERR-INVALID-INPUT" }
  if (royaltyRate > 10000) return { success: false, error: "ERR-INVALID-INPUT" }
  if (!licenseType || licenseType.length === 0) return { success: false, error: "ERR-INVALID-INPUT" }
  
  // Check for duplicate hash
  if (registry.contentHashRegistry.has(hash)) {
    return { success: false, error: "ERR-ALREADY-EXISTS" }
  }
  
  const contentId = registry.nextContentId++
  
  // Register content
  registry.contentRegistry.set(contentId, {
    creator: sender,
    title,
    description,
    contentHash: hash,
    createdAt: Date.now(),
    royaltyRate,
    price,
    isActive: true,
    licenseType,
  })
  
  // Set ownership
  registry.contentOwnership.set(contentId, {
    owner: sender,
    transferredAt: null,
  })
  
  // Register hash
  registry.contentHashRegistry.set(hash, {
    contentId,
    creator: sender,
  })
  
  // Update creator stats
  const stats = registry.creatorStats.get(sender) || { totalContent: 0, activeContent: 0 }
  stats.totalContent++
  stats.activeContent++
  registry.creatorStats.set(sender, stats)
  
  return { success: true, contentId }
}

function transferOwnership(registry, sender, contentId, newOwner) {
  const ownership = registry.contentOwnership.get(contentId)
  if (!ownership) return { success: false, error: "ERR-CONTENT-NOT-FOUND" }
  
  if (ownership.owner !== sender) return { success: false, error: "ERR-NOT-AUTHORIZED" }
  
  registry.contentOwnership.set(contentId, {
    owner: newOwner,
    transferredAt: Date.now(),
  })
  
  return { success: true }
}

function verifyOwnership(registry, contentId, claimedOwner) {
  const ownership = registry.contentOwnership.get(contentId)
  return ownership ? ownership.owner === claimedOwner : false
}

function updateContentMetadata(registry, sender, contentId, title, description, price, licenseType) {
  const content = registry.contentRegistry.get(contentId)
  const ownership = registry.contentOwnership.get(contentId)
  
  if (!content || !ownership) return { success: false, error: "ERR-CONTENT-NOT-FOUND" }
  if (ownership.owner !== sender) return { success: false, error: "ERR-NOT-AUTHORIZED" }
  
  if (!title || !description || !licenseType) return { success: false, error: "ERR-INVALID-INPUT" }
  
  registry.contentRegistry.set(contentId, {
    ...content,
    title,
    description,
    price,
    licenseType,
  })
  
  return { success: true }
}

function deactivateContent(registry, sender, contentId) {
  const content = registry.contentRegistry.get(contentId)
  const ownership = registry.contentOwnership.get(contentId)
  
  if (!content || !ownership) return { success: false, error: "ERR-CONTENT-NOT-FOUND" }
  if (ownership.owner !== sender) return { success: false, error: "ERR-NOT-AUTHORIZED" }
  
  registry.contentRegistry.set(contentId, {
    ...content,
    isActive: false,
  })
  
  return { success: true }
}

function reactivateContent(registry, sender, contentId) {
  const content = registry.contentRegistry.get(contentId)
  const ownership = registry.contentOwnership.get(contentId)
  
  if (!content || !ownership) return { success: false, error: "ERR-CONTENT-NOT-FOUND" }
  if (ownership.owner !== sender) return { success: false, error: "ERR-NOT-AUTHORIZED" }
  
  registry.contentRegistry.set(contentId, {
    ...content,
    isActive: true,
  })
  
  return { success: true }
}
