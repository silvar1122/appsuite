import { useEffect, useState } from 'react'
import { closeTicket, getTickets, startTicket } from '../authApi'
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
    const [startingTicketId, setStartingTicketId] = useState(null)
    const [closingTicketId, setClosingTicketId] = useState(null)
    const [closeFormTicketId, setCloseFormTicketId] = useState(null)
    const [resolutionRemark, setResolutionRemark] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [statusInput, setStatusInput] = useState('')
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('')

    const canManageTickets = user.roles?.includes('asset_manager') ?? false

    useEffect(() => {
        let active = true

        setLoading(true)
        setLoadError('')

        getTickets(page, { search, status: statusFilter })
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
    }, [page, reloadKey, search, statusFilter])

    function applyTicketFilters(event) {
        event.preventDefault()
        setPage(1)
        setSearch(searchInput.trim())
        setStatusFilter(statusInput)
    }

    async function handleStartTicket(ticket) {
        setStartingTicketId(ticket.id)
        setActionError('')
        setActionMessage('')

        try {
            await startTicket(ticket.id)
            setActionMessage(`Ticket for ${ticket.asset.asset_tag} is now in progress.`)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setActionError(requestError.message)
        } finally {
            setStartingTicketId(null)
        }
    }

    async function handleCloseTicket(event, ticket) {
        event.preventDefault()

        const remark = resolutionRemark.trim()
        if (!remark) {
            setActionError('Enter a resolution remark before closing the ticket.')
            return
        }

        setClosingTicketId(ticket.id)
        setActionError('')
        setActionMessage('')

        try {
            await closeTicket(ticket.id, remark)
            setActionMessage(`Ticket for ${ticket.asset.asset_tag} was closed.`)
            setCloseFormTicketId(null)
            setResolutionRemark('')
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

            <form onSubmit={applyTicketFilters}>
                <label className="field">
                    <span>Search tickets</span>
                    <input
                        type="search"
                        maxLength={100}
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        placeholder="Asset tag or issue description"
                    />
                </label>

                <label className="field">
                    <span>Status</span>
                    <select
                        value={statusInput}
                        onChange={(event) => setStatusInput(event.target.value)}
                    >
                        <option value="">All statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="closed">Closed</option>
                    </select>
                </label>

                <button type="submit">Apply filters</button>
            </form>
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
                                <p>Status: {ticket.status.replace('_', ' ')}</p>
                                <p>{ticket.description}</p>
                                <p>Created: {new Date(ticket.created_at).toLocaleString()}</p>

                                {ticket.started_at && (
                                    <p>
                                        In progress since {new Date(ticket.started_at).toLocaleString()}
                                        {ticket.started_by && (
                                            <> by {ticket.started_by.first_name} {ticket.started_by.last_name}</>
                                        )}
                                    </p>
                                )}

                                {ticket.closed_at && (
                                    <p>
                                        Closed: {new Date(ticket.closed_at).toLocaleString()}
                                        {ticket.closed_by && (
                                            <> by {ticket.closed_by.first_name} {ticket.closed_by.last_name}</>
                                        )}
                                    </p>
                                )}

                                {ticket.resolution_remark && (
                                    <p>Resolution: {ticket.resolution_remark}</p>
                                )}

                                {canManageTickets && ticket.status === 'open' && (
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => handleStartTicket(ticket)}
                                        disabled={startingTicketId === ticket.id}
                                    >
                                        {startingTicketId === ticket.id
                                            ? 'Updating…'
                                            : 'Move to In Progress'}
                                    </button>
                                )}

                                {canManageTickets && ticket.status === 'in_progress' && (
                                    closeFormTicketId === ticket.id ? (
                                        <form onSubmit={(event) => handleCloseTicket(event, ticket)}>
                                            <label className="field">
                                                <span>Resolution remark</span>
                                                <textarea
                                                    value={resolutionRemark}
                                                    onChange={(event) => setResolutionRemark(event.target.value)}
                                                    maxLength={2000}
                                                    rows={4}
                                                    required
                                                />
                                            </label>
                                            <button type="submit" disabled={closingTicketId === ticket.id}>
                                                {closingTicketId === ticket.id ? 'Closing…' : 'Confirm close'}
                                            </button>
                                            <button
                                                type="button"
                                                className="secondary-button"
                                                onClick={() => {
                                                    setCloseFormTicketId(null)
                                                    setResolutionRemark('')
                                                    setActionError('')
                                                }}
                                                disabled={closingTicketId === ticket.id}
                                            >
                                                Cancel
                                            </button>
                                        </form>
                                    ) : (
                                        <button
                                            type="button"
                                            className="secondary-button"
                                            onClick={() => {
                                                setCloseFormTicketId(ticket.id)
                                                setResolutionRemark('')
                                                setActionError('')
                                            }}
                                        >
                                            Close ticket
                                        </button>
                                    )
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