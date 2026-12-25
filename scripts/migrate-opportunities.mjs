import mongoose from 'mongoose'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataFile = path.join(root, 'server', 'data', 'opportunities.json')

const opportunitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    company: String,
    type: String,
    budget: String,
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    starred: { type: Boolean, default: false },
  },
  { timestamps: true },
)

const Opportunity =
  mongoose.models.Opportunity || mongoose.model('Opportunity', opportunitySchema)

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required')
  process.exit(1)
}

try {
  const raw = await fs.readFile(dataFile, 'utf8')
  const records = JSON.parse(raw)
  if (!Array.isArray(records)) throw new Error(`${dataFile} does not contain an array`)

  await mongoose.connect(process.env.MONGODB_URI)
  let inserted = 0
  for (const record of records) {
    const createdAt = record.createdAt ? new Date(record.createdAt) : new Date()
    const exists = await Opportunity.findOne({
      name: record.name,
      email: record.email,
      message: record.message,
      createdAt,
    }).lean()
    if (exists) continue

    await Opportunity.create({
      name: record.name,
      email: record.email,
      company: record.company || '',
      type: record.type || 'General',
      budget: record.budget || '',
      message: record.message,
      read: Boolean(record.read),
      archived: Boolean(record.archived),
      starred: Boolean(record.starred),
      createdAt,
      updatedAt: createdAt,
    })
    inserted++
  }
  console.log(`Migrated ${inserted} opportunity record(s).`)
} catch (error) {
  if (error.code === 'ENOENT') {
    console.log('No existing JSON data file found; nothing to migrate.')
  } else {
    console.error(error)
    process.exitCode = 1
  }
} finally {
  await mongoose.disconnect()
}
