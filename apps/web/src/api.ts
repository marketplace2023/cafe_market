import { useCallback, useEffect, useState } from "react"
import type { Inquiry, Listing, Request, User } from "@workspace/shared"
import { useRef } from "react"
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isForm = options.body instanceof FormData
  const response = await fetch("/api" + path, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  })
  const body = await response
    .json()
    .catch(() => ({ message: "Respuesta no válida del servidor" }))
  if (!response.ok)
    throw new ApiError(
      body.message || "No se pudo completar la operación",
      response.status
    )
  return body as T
}
export function useMarket() {
  const [user, setUser] = useState<User | null>(null)
  const [items, setItems] = useState<Listing[]>([])
  const [requests, setRequests] = useState<Request[]>([])
  const [favorites, setFavorites] = useState<string[]>([])
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const revision = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++revision.current
    try {
      const session = api<User | null>("/auth/me").then((u) => {
        if (current === revision.current) setUser(u)
        return u
      })
      const [u, publicItems] = await Promise.all([
        session,
        api<Listing[]>("/listings"),
      ])
      const [mine, mineRequests, favs, saved, messages, availableRequests] = u
        ? await Promise.all([
            api<Listing[]>("/me/listings"),
            api<Request[]>("/me/requests"),
            api<string[]>("/favorites"),
            api<Listing[]>("/favorites/listings"),
            api<Inquiry[]>("/me/inquiries"),
            api<Request[]>("/requests"),
          ])
        : ([[], [], [], [], [], []] as [
            Listing[],
            Request[],
            string[],
            Listing[],
            Inquiry[],
            Request[],
          ])
      if (current !== revision.current) return
      setItems([
        ...new Map(
          [...publicItems, ...saved, ...mine].map((i) => [i.id, i])
        ).values(),
      ])
      setRequests([
        ...new Map(
          [...availableRequests, ...mineRequests].map((r) => [r.id, r])
        ).values(),
      ])
      setFavorites(favs)
      setInquiries(messages)
      setError("")
    } catch (e) {
      if (current !== revision.current) return
      setError(
        e instanceof Error ? e.message : "No se pudo conectar con el servidor"
      )
    } finally {
      if (current === revision.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
    const update = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener("visibilitychange", update)
    return () => document.removeEventListener("visibilitychange", update)
  }, [refresh])
  return {
    user,
    items,
    requests,
    favorites,
    inquiries,
    loading,
    error,
    refresh,
  }
}
