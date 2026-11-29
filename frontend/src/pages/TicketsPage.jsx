import { useEffect, useState } from 'react'
import { closeTicket, getTickets } from '../authApi'
import '../App.css'

export default function TicketsPage({ user }) {
    const [tickets, setTickets] = useState([])
    const [meta, setMeta] = useState(null)
    const [page, setPage] = useState(1)
    const [reloadKey, setReloadKey] = useState(0)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [actionError, setActionError] = useState('')
    const [actionMessage, setActionMessage] = useState('')
    const [closingTicketId, setClosingTicketId] = useState(null)

    const canCloseTickets = user.roles?.includes('asset_manager') ?? false

    useEffect(() => {
        let active = true

        setLoading(true)
        setLoadError('')

        getTickets(page)
            .then((result) => {
                if (!active) return
                setTickets(result.data)
                setMeta(result.meta)
            })
            .catch((requestError) => {
                if (active) setLoadError(requestError.message)
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [page, reloadKey])

    async function handleCloseTicket(ticket) {
        if (!window.confirm(`Close the ticket for ${ticket.asset.asset_tag}?`)) {
            return
        }

        setClosingTicketId(ticket.id)
        setActionError('')
        setActionMessage('')

        try {
            await closeTicket(ticket.id)
            setActionMessage(`Ticket for ${ticket.asset.asset_tag} was closed.`)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setActionError(requestError.message)
        } finally {
            setClosingTicketId(null)
        }
    }

    return (
        <section className="form-card">
            <h1>Asset issue tickets</h1>
            <p className="intro">
                Signed in as {user.first_name} {user.last_name}.
            </p>
            <a className="text-link" href="/">Back to assets</a>

            {actionMessage && <p className="notice" role="status">{actionMessage}</p>}
            {actionError && <p className="notice error" role="alert">{actionError}</p>}

            {loading ? (
                <p role="status">Loading tickets…</p>
            ) : loadError ? (
                <p className="notice error" role="alert">{loadError}</p>
            ) : tickets.length === 0 ? (
                <p className="hint">No tickets to display.</p>
            ) : (
                <>
                    <ul className="asset-list">
                        {tickets.map((ticket) => (
                            <li className="asset-item" key={ticket.id}>
                                <h2>{ticket.asset.asset_tag} — {ticket.asset.type}</h2>
                                <p>Reported by: {ticket.reporter.first_name} {ticket.reporter.last_name}</p>
                                <p>Status: {ticket.status}</p>
                                <p>{ticket.description}</p>
                                <p>Created: {new Date(ticket.created_at).toLocaleString()}</p>
                                {ticket.closed_at && (
                                    <p>Closed: {new Date(ticket.closed_at).toLocaleString()}</p>
                                )}

                                {canCloseTickets && ticket.status === 'open' && (
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => handleCloseTicket(ticket)}
                                        disabled={closingTicketId === ticket.id}
                                    >
                                        {closingTicketId === ticket.id
                                            ? 'Closing…'
                                            : 'Close ticket'}
                                    </button>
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