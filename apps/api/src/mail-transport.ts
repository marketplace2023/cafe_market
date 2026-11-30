import nodemailer from "nodemailer"
import { env } from "./env.js"

type MailMessage = {
  to: string
  subject: string
  text: string
}

function brevoConfig() {
  const apiKey = process.env.BREVO_API_KEY?.trim()
  const sender = process.env.BREVO_SENDER_EMAIL?.trim()
  if (!apiKey && !sender) return
  return { apiKey, sender }
}

export function mailEnabled() {
  const brevo = brevoConfig()
  if (brevo) return Boolean(brevo.apiKey && brevo.sender)
  return (
    !env.production || Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM)
  )
}

export function createMailTransport(): {
  send(message: MailMessage): Promise<void>
  close?(): void
} {
  const brevo = brevoConfig()
  if (brevo) {
    const { apiKey, sender } = brevo
    if (!apiKey || !sender) throw new Error("Configuración de Brevo incompleta")
    return {
      async send(message) {
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(7000),
          headers: {
            "api-key": apiKey,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            sender: { email: sender, name: "CaféMarket" },
            to: [{ email: message.to }],
            subject: message.subject,
            textContent: message.text,
          }),
        })
        await response.body?.cancel().catch(() => undefined)
        if (!response.ok)
          throw new Error(`Brevo rechazó el envío (${response.status})`)
      },
    }
  }

  const smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "127.0.0.1",
    port: Number(process.env.SMTP_PORT || 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER
      ? {
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          },
        }
      : {}),
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: env.netlify ? 7000 : 10000,
  })
  return {
    async send(message) {
      await smtp.sendMail({
        from: process.env.SMTP_FROM || "CaféMarket <no-reply@cafemarket.local>",
        ...message,
      })
    },
    close: () => smtp.close(),
  }
}
