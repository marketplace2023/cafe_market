import { execFileSync } from "node:child_process"
import {
  mkdir,
  writeFile,
  readFile,
  cp,
  readdir,
  stat,
  unlink,
} from "node:fs/promises"
import { resolve, relative } from "node:path"
import { createHash } from "node:crypto"
import { fileURLToPath } from "node:url"
const root = resolve(fileURLToPath(new URL("..", import.meta.url)))
const lock = resolve(root, "apps/api/maintenance.lock")
const container = process.env.BACKUP_CONTAINER || "cafe-market-postgres-1"
const database = process.env.BACKUP_DATABASE || "cafemarket"
const user = process.env.BACKUP_USER || "cafe"
if (
  !/^[a-zA-Z0-9_-]+$/.test(container) ||
  !/^\w+$/.test(database) ||
  !/^\w+$/.test(user)
)
  throw new Error("Identificadores de copia inválidos")
const dir = resolve(
  root,
  "backups",
  new Date().toISOString().replace(/[:.]/g, "-")
)
const docker = (args, input) =>
  execFileSync("docker", ["exec", "-i", container, ...args], {
    input,
    maxBuffer: 512 * 1024 * 1024,
  })
async function files(path, prefix = "") {
  let out = []
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const name = prefix + entry.name
    if (entry.isDirectory())
      out.push(...(await files(resolve(path, entry.name), name + "/")))
    else
      out.push({
        name,
        hash: createHash("sha256")
          .update(await readFile(resolve(path, entry.name)))
          .digest("hex"),
      })
  }
  return out
}
await writeFile(lock, "backup\n", { flag: "wx" })
try {
  let ready = false
  for (let i = 0; i < 40; i++) {
    const r = await fetch(
      "http://localhost:" + (process.env.PORT || 4001) + "/api/health"
    ).then((r) => r.json())
    if (r.maintenance && r.activeWrites === 0) {
      ready = true
      break
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  if (!ready)
    throw new Error(
      "No se pudo detener la escritura de la aplicación para hacer la copia"
    )
  await mkdir(dir, { recursive: true })
  const dump = docker([
    "pg_dump",
    "-U",
    user,
    "-Fc",
    "--no-owner",
    "--no-acl",
    database,
  ])
  await writeFile(resolve(dir, "database.dump"), dump)
  for (const name of ["uploads", "private-documents"]) {
    const path = resolve(root, "apps/api", name)
    await mkdir(path, { recursive: true })
    await cp(path, resolve(dir, name), {
      recursive: true,
      errorOnExist: true,
      force: false,
    })
  }
  const manifest = {
    createdAt: new Date().toISOString(),
    database,
    files: [
      ...(await files(resolve(dir, "uploads"), "uploads/")),
      ...(await files(resolve(dir, "private-documents"), "private-documents/")),
    ],
  }
  await writeFile(
    resolve(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  )
  if (process.argv.includes("--verify")) {
    const check = "cafe_restore_" + Date.now()
    docker(["createdb", "-U", user, "-T", "template0", check])
    docker(
      [
        "pg_restore",
        "-U",
        user,
        "--no-owner",
        "--no-acl",
        "--single-transaction",
        "-d",
        check,
      ],
      dump
    )
    const result = docker([
      "psql",
      "-U",
      user,
      "-d",
      check,
      "-Atc",
      "SELECT json_build_object('users',(SELECT count(*) FROM users),'listings',(SELECT count(*) FROM listings),'deals',(SELECT count(*) FROM deals),'schema',(SELECT count(*) FROM schema_migrations));",
    ])
      .toString()
      .trim()
    const original = docker([
      "psql",
      "-U",
      user,
      "-d",
      database,
      "-Atc",
      "SELECT json_build_object('users',(SELECT count(*) FROM users),'listings',(SELECT count(*) FROM listings),'deals',(SELECT count(*) FROM deals),'schema',(SELECT count(*) FROM schema_migrations));",
    ])
      .toString()
      .trim()
    if (result !== original)
      throw new Error("La restauración no coincide con el origen")
    for (const f of manifest.files) {
      const hash = createHash("sha256")
        .update(await readFile(resolve(dir, f.name)))
        .digest("hex")
      if (hash !== f.hash)
        throw new Error("No coincide la imagen/documento: " + f.name)
    }
    await writeFile(
      resolve(dir, "restore-verification.json"),
      JSON.stringify(
        {
          verifiedAt: new Date().toISOString(),
          database: check,
          counts: JSON.parse(result),
          filesVerified: manifest.files.length,
        },
        null,
        2
      )
    )
    docker(["dropdb", "-U", user, check])
    console.log("Restauración verificada y archivos comprobados.")
  }
  console.log("Copia creada:", dir)
} finally {
  await unlink(lock)
}
