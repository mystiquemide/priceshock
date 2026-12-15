"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Upload, X } from "lucide-react"
import { formatUserFacingApiError } from "./types"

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
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(
          formatUserFacingApiError(
            res.status,
            json.error,
            "Couldn't upload this cohort. Check that the CSV has 1 to 500 accounts, then try again."
          )
        )
        setDetails(res.status < 500 && Array.isArray(json.details) ? json.details : [])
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
      setError("Couldn't reach the server. Check your connection and try again.")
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="w-full max-w-xl rounded-[24px] border border-[#292D30] bg-[#000000] p-8 ps-enter">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="csv-modal-title"
              className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]"
            >
              Upload customer cohort CSV
            </h2>
            <p className="mt-1.5 text-sm text-[#A1A4A5]">
              Uploaded cohorts and their scenarios are purged on the next request after 24 hours.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close upload dialog"
            className="ps-ghost-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {created ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 text-sm text-[#F0F0F0]">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                <span className="font-mono text-xs text-[#34D399]">UPLOAD_COMPLETE</span>
              </div>
              <p className="mt-2">
                Loaded{" "}
                <span className="font-mono text-[#00E5FF] tabular-nums">
                  {created.accountCount} accounts
                </span>{" "}
                into <span className="text-[#FFFFFF]">{created.name}</span>. Your simulator is now
                running on this cohort.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A4A5]">
                Owner token. Keep it private. You need it to access, replay, or delete this uploaded cohort and its scenarios.
              </label>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-[6px] border border-[#292D30] bg-[#000000] px-3 py-2.5 font-mono text-xs text-[#00E5FF]">
                  {created.ownerToken}
                </code>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-medium"
                >
                  {copiedToken ? (
                    <Check className="h-4 w-4 text-[#34D399]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedToken ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <p className="mt-2 text-xs text-[#A1A4A5]">
                Expires{" "}
                <span className="font-mono text-[#F0F0F0]">
                  {new Date(created.expiresAt).toLocaleString()}
                </span>
                . Never sent in URLs; transmitted only in the{" "}
                <code className="font-mono text-[#F0F0F0]">x-owner-token</code> header.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="ps-ghost-btn inline-flex min-h-[44px] items-center px-5 text-sm font-medium"
              >
                Use uploaded cohort
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="cohort-name" className="block text-sm font-medium text-[#F0F0F0]">
                Cohort name
              </label>
              <input
                id="cohort-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Q4 Active Accounts"
                className="mt-2 min-h-[44px] w-full rounded-[6px] border border-[#292D30] bg-[#000000] px-3 text-sm text-[#FFFFFF] placeholder:text-[#6E727A] focus:border-[#FFFFFF]"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="csv-input" className="text-sm font-medium text-[#F0F0F0]">
                  CSV rows (<span className="font-mono text-xs">1..500</span> accounts)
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
                    className="inline-flex min-h-[44px] items-center px-2 font-mono text-xs text-[#A1A4A5] transition-colors duration-150 ease-out hover:text-[#FFFFFF]"
                  >
                    Fill 3-row example
                  </button>
                  <label className="ps-ghost-btn inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium">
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
                className="mt-2 w-full rounded-[6px] border border-[#292D30] bg-[#000000] p-3 font-mono text-xs text-[#F0F0F0] placeholder:text-[#6E727A] focus:border-[#FFFFFF]"
              />
              <p className="mt-1.5 text-xs text-[#A1A4A5]">
                Required:{" "}
                <code className="font-mono text-[#F0F0F0]">account_name</code>,{" "}
                <code className="font-mono text-[#F0F0F0]">seats</code>,{" "}
                <code className="font-mono text-[#F0F0F0]">monthly_credits</code>,{" "}
                <code className="font-mono text-[#F0F0F0]">current_mrr</code>,{" "}
                <code className="font-mono text-[#F0F0F0]">compute_cost</code> (optional:{" "}
                <code className="font-mono text-[#F0F0F0]">segment</code>,{" "}
                <code className="font-mono text-[#F0F0F0]">usage_trend_pct</code>).
              </p>
              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-[6px] border border-[#F87171] bg-[#000000] p-3 text-xs text-[#F87171]"
                >
                  <p className="font-medium">{error}</p>
                  {details.length > 1 && (
                    <ul className="mt-1.5 list-disc pl-4 space-y-0.5 font-mono">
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
                className="ps-ghost-btn inline-flex min-h-[44px] items-center px-4 text-sm font-medium text-[#A1A4A5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="ps-ghost-btn inline-flex min-h-[44px] items-center px-5 text-sm font-medium"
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
