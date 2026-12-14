"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Upload, X } from "lucide-react"

interface UploadedCohortPayload {
  cohortId: string
  name: string
  ownerToken: string
  expiresAt: string
  accountCount: number
}

interface CsvUploadModalProps {
  open: boolean
  onClose: () => void
  onUploaded: (payload: UploadedCohortPayload) => void
}

const SAMPLE_CSV = `account_name,segment,seats,monthly_credits,current_mrr,compute_cost
Acme Robotics,Enterprise,60,620000,1499,1180
Loomworks Data,Growth,16,180000,499,360
Pinecone Studio,Starter,3,18000,99,35`

export function CsvUploadModal({ open, onClose, onUploaded }: CsvUploadModalProps) {
  const [name, setName] = useState("")
  const [csvText, setCsvText] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [details, setDetails] = useState<string[]>([])
  const [created, setCreated] = useState<UploadedCohortPayload | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setCsvText(text)
    if (!name.trim()) {
      setName(file.name.replace(/\.csv$/i, ""))
    }
    setError(null)
    setDetails([])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setDetails([])

    if (!csvText.trim()) {
      setError("Paste CSV rows or select a .csv file before uploading.")
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch("/api/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Uploaded CSV Cohort",
          csvText,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || "Upload failed.")
        setDetails(Array.isArray(json.details) ? json.details : [])
        return
      }

      const payload: UploadedCohortPayload = {
        cohortId: json.cohort.id,
        name: json.cohort.name,
        ownerToken: json.ownerToken,
        expiresAt: json.expiresAt,
        accountCount: json.accountCount,
      }
      setCreated(payload)
      onUploaded(payload)
    } catch {
      setError("Network error while uploading cohort. Please retry.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopyToken = async () => {
    if (!created) return
    await navigator.clipboard.writeText(created.ownerToken)
    setCopiedToken(true)
    setTimeout(() => setCopiedToken(false), 2000)
  }

  const handleResetAndClose = () => {
    setCreated(null)
    setError(null)
    setDetails([])
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-text/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="w-full max-w-xl rounded-lg border border-line bg-surface p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="csv-modal-title" className="text-lg font-semibold text-text">
              Upload customer cohort CSV
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Uploaded cohorts stay private behind an owner token and delete automatically after 24 hours.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close upload dialog"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-text"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {created ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-line bg-safe-bg p-4 text-sm text-safe">
              Loaded <strong>{created.accountCount} accounts</strong> into{" "}
              <strong>{created.name}</strong>. Your simulator is now running on this cohort.
            </div>
            <div>
              <label className="block text-xs font-medium text-text-muted">
                Private owner token (save this if you share a scenario link)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded border border-line bg-bg px-3 py-2.5 font-mono text-xs text-text">
                  {created.ownerToken}
                </code>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-subtle"
                >
                  {copiedToken ? <Check className="h-4 w-4 text-safe" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedToken ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <p className="mt-2 text-xs text-text-muted">
                Expires at {new Date(created.expiresAt).toLocaleString()}. Never sent in URLs; transmitted only in the{" "}
                <code className="font-mono">x-owner-token</code> header.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover"
              >
                Use uploaded cohort
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="cohort-name" className="block text-sm font-medium text-text">
                Cohort name
              </label>
              <input
                id="cohort-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Q4 Active Accounts"
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-text"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="csv-input" className="text-sm font-medium text-text">
                  CSV rows (1 to 500 accounts)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCsvText(SAMPLE_CSV)
                      if (!name.trim()) setName("3-Account Quick CSV")
                      setError(null)
                      setDetails([])
                    }}
                    className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-accent hover:underline"
                  >
                    Fill 3-row example
                  </button>
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-text hover:bg-surface-subtle">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Choose .csv</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              <textarea
                id="csv-input"
                rows={6}
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="account_name,segment,seats,monthly_credits,current_mrr,compute_cost"
                className="mt-1.5 w-full rounded-md border border-line-strong bg-bg p-3 font-mono text-xs text-text"
              />
              <p className="mt-1 text-xs text-text-muted">
                Required columns: <code className="font-mono">account_name</code>,{" "}
                <code className="font-mono">seats</code>,{" "}
                <code className="font-mono">monthly_credits</code>,{" "}
                <code className="font-mono">current_mrr</code>,{" "}
                <code className="font-mono">compute_cost</code> (optional: <code className="font-mono">segment</code>,{" "}
                <code className="font-mono">usage_trend_pct</code>).
              </p>
              {error && (
                <div
                  role="alert"
                  className="mt-2 rounded-md border border-danger/30 bg-danger-bg p-3 text-xs text-danger"
                >
                  <p className="font-medium">{error}</p>
                  {details.length > 1 && (
                    <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                      {details.slice(0, 5).map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="inline-flex min-h-[44px] items-center rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
              >
                {submitting ? "Uploading..." : "Upload and simulate"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
