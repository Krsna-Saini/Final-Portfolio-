import mongoose, { Schema } from 'mongoose'

let connectionPromise

const opportunitySchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 160 },
    company: { type: String, default: '', maxlength: 160 },
    type: { type: String, default: 'General', maxlength: 60 },
    budget: { type: String, default: '', maxlength: 60 },
    message: { type: String, required: true, maxlength: 4000 },
    read: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    starred: { type: Boolean, default: false },
  },
  { timestamps: true },
)

const Opportunity =
  mongoose.models.Opportunity || mongoose.model('Opportunity', opportunitySchema)

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured')
  }
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI, {
      bufferCommands: false,
    }).catch((error) => {
      connectionPromise = undefined
      throw error
    })
  }
  await connectionPromise
}

function serialize(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    company: doc.company,
    type: doc.type,
    budget: doc.budget,
    message: doc.message,
    read: doc.read,
    archived: doc.archived,
    starred: doc.starred,
    createdAt: doc.createdAt.toISOString(),
  }
}

export async function readAll() {
  await connectDatabase()
  const docs = await Opportunity.find().sort({ createdAt: -1 }).lean()
  return docs.map(serialize)
}

export async function createOpportunity(input) {
  await connectDatabase()
  const doc = await Opportunity.create({
    name: String(input.name || '').slice(0, 120),
    email: String(input.email || '').slice(0, 160),
    company: String(input.company || '').slice(0, 160),
    type: String(input.type || 'General').slice(0, 60),
    budget: String(input.budget || '').slice(0, 60),
    message: String(input.message || '').slice(0, 4000),
  })
  return serialize(doc)
}

export async function updateOpportunity(id, patch) {
  await connectDatabase()
  if (!mongoose.isValidObjectId(id)) return null
  const update = {}
  for (const key of ['read', 'archived', 'starred']) {
    if (key in patch) update[key] = Boolean(patch[key])
  }
  const doc = await Opportunity.findByIdAndUpdate(id, update, { new: true })
  return doc ? serialize(doc) : null
}

export async function deleteOpportunity(id) {
  await connectDatabase()
  if (!mongoose.isValidObjectId(id)) return false
  const result = await Opportunity.findByIdAndDelete(id)
  return Boolean(result)
}

export async function getStats() {
  await connectDatabase()
  const [total, unread, starred, archived] = await Promise.all([
    Opportunity.countDocuments(),
    Opportunity.countDocuments({ read: false, archived: false }),
    Opportunity.countDocuments({ starred: true, archived: false }),
    Opportunity.countDocuments({ archived: true }),
  ])
  return { total, unread, starred, archived }
}
