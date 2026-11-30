import { useEffect, useState } from 'react'
import { getAuditLogs } from '../authApi'
import '../App.css'

export default function AuditLogsPage() {
    const [logs, setLogs] = useState([])
    const [meta, setMeta] = useState(null)
    const [page, setPage] = useState(1)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        setLoading(true)
        setError('')

        getAuditLogs(page)
            .then((result) => {
                if (!active) return
                setLogs(result.data)
                setMeta(result.meta)
            })
            .catch((requestError) => {
                if (active) setError(requestError.message)
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [page])

    return (
        <section className="form-card">
            <h1>Audit log</h1>
            <p className="intro">A record of actions performed in the asset register.</p>
            <a className="text-link" href="/">Back to assets</a>

            {loading ? (
                <p role="status">Loading audit log…</p>
            ) : error ? (
                <p className="notice error" role="alert">{error}</p>
            ) : logs.length === 0 ? (
                <p className="hint">No audit events to display.</p>
            ) : (
                <>
                    <ul className="asset-list">
                        {logs.map((log) => (
                            <li className="asset-item" key={log.id}>
                                <h2>{log.event_type.replaceAll('.', ' ')}</h2>
                                <p>
                                    Actor:{' '}
                                    {log.actor
                                        ? `${log.actor.first_name} ${log.actor.last_name}`
                                        : 'System or command'}
                                </p>
                                <p>
                                    Subject:{' '}
                                    {log.subject_type
                                        ? `${log.subject_type}${log.subject_id ? ` #${log.subject_id}` : ''}`
                                        : 'Not specified'}
                                </p>
                                {log.created_at && (
                                    <p>{new Date(log.created_at).toLocaleString()}</p>
                                )}
                                {log.metadata && (
                                    <details>
                                        <summary>Event details</summary>
                                        <pre>{JSON.stringify(log.metadata, null, 2)}</pre>
                                    </details>
                                )}
                            </li>
                        ))}
                    </ul>

                    <div className="asset-pagination">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setPage((current) => current - 1)}
                            disabled={!meta || page <= 1}
                        >
                            Previous
                        </button>
                        <span>Page {meta.current_page} of {meta.last_page}</span>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setPage((current) => current + 1)}
                            disabled={!meta || page >= meta.last_page}
                        >
                            Next
                        </button>
                    </div>
                </>
            )}
        </section>
    )
}