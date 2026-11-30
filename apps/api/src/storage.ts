import { getStore } from "@netlify/blobs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { env } from "./env.js"

type StorageKind = "uploads" | "private-documents"
const directories = {
  uploads: env.uploads,
  "private-documents": resolve(env.uploads, "../private-documents"),
}

function store(kind: StorageKind) {
  return getStore({ name: "cafemarket-" + kind, consistency: "strong" })
}

export async function saveFile(
  kind: StorageKind,
  name: string,
  bytes: Uint8Array
) {
  if (env.netlify) {
    const { modified } = await store(kind).set(
      name,
      new Blob([Uint8Array.from(bytes)]),
      { onlyIfNew: true }
    )
    if (!modified) throw new Error("El archivo ya existe")
    return
  }
  await mkdir(directories[kind], { recursive: true })
  await writeFile(resolve(directories[kind], name), bytes, { flag: "wx" })
}

export async function loadFile(
  kind: StorageKind,
  name: string
): Promise<ArrayBuffer | null> {
  if (env.netlify) return store(kind).get(name, { type: "arrayBuffer" })
  try {
    return Uint8Array.from(await readFile(resolve(directories[kind], name)))
      .buffer
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    throw error
  }
}
