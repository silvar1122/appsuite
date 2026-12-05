import { useEffect, useState } from 'react'
import { assignAsset, createAsset, getAssets, getEmployees, returnAsset, createTicket, retireAsset, deleteAsset } from '../authApi'
import '../App.css'

const emptyForm = {
    asset_tag: '',
    type: '',
    manufacturer: '',
    model: '',
    serial_number: '',
}

export default function AssetsPage({ user, onSignOut, signingOut, error }) {
    const [assets, setAssets] = useState([])
    const [meta, setMeta] = useState(null)
    const [page, setPage] = useState(1)
    const [reloadKey, setReloadKey] = useState(0)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [showCreateForm, setShowCreateForm] = useState(false)
    const [form, setForm] = useState(emptyForm)
    const [creating, setCreating] = useState(false)
    const [createError, setCreateError] = useState('')
    const [createdMessage, setCreatedMessage] = useState('')
    const [employees, setEmployees] = useState([])
    const [assigningAssetId, setAssigningAssetId] = useState(null)
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
    const [assigning, setAssigning] = useState(false)
    const [assignmentError, setAssignmentError] = useState('')
    const [assignedMessage, setAssignedMessage] = useState('')
    const [loadingEmployees, setLoadingEmployees] = useState(false)
    const [employeesError, setEmployeesError] = useState('')
    const [returningAssignmentId, setReturningAssignmentId] = useState(null)
    const [returnReason, setReturnReason] = useState('')
    const [returning, setReturning] = useState(false)
    const [returnError, setReturnError] = useState('')
    const [returnedMessage, setReturnedMessage] = useState('')
    const [reportingAssetId, setReportingAssetId] = useState(null)
    const [ticketDescription, setTicketDescription] = useState('')
    const [creatingTicket, setCreatingTicket] = useState(false)
    const [ticketError, setTicketError] = useState('')
    const [ticketMessage, setTicketMessage] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [statusInput, setStatusInput] = useState('')
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('')

    const [retiringAssetId, setRetiringAssetId] = useState(null)
    const [retirementReason, setRetirementReason] = useState('')
    const [savingRetirement, setSavingRetirement] = useState(false)
    const [retirementError, setRetirementError] = useState('')
    const [retiredMessage, setRetiredMessage] = useState('')

    const [deletingAssetId, setDeletingAssetId] = useState(null)
    const [deleteError, setDeleteError] = useState('')
    const [deleteMessage, setDeleteMessage] = useState('')

    const canCreateAssets = user.roles?.includes('asset_manager') ?? false


    useEffect(() => {
        let active = true

        setLoading(true)
        setLoadError('')

        getAssets(page, { search, status: statusFilter })
            .then((result) => {
                if (!active) return
                setAssets(result.data)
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

    useEffect(() => {
        if (!canCreateAssets) return

        let active = true
        setLoadingEmployees(true)
        setEmployeesError('')

        getEmployees(1)
            .then((result) => {
                if (!active) return

                setEmployees(
                    result.data.filter((employee) => employee.account_status === 'active'),
                )
            })
            .catch((requestError) => {
                if (active) setEmployeesError(requestError.message)
            })
            .finally(() => {
                if (active) setLoadingEmployees(false)
            })

        return () => {
            active = false
        }
    }, [canCreateAssets])


    function applyAssetFilters(event) {
        event.preventDefault()
        setPage(1)
        setSearch(searchInput.trim())
        setStatusFilter(statusInput)
    }

    function handleFieldChange(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleCreateAsset(event) {
        event.preventDefault()
        setCreating(true)
        setCreateError('')
        setCreatedMessage('')

        const payload = {
            asset_tag: form.asset_tag.trim(),
            type: form.type.trim(),
            manufacturer: form.manufacturer.trim() || null,
            model: form.model.trim() || null,
            serial_number: form.serial_number.trim() || null,
        }

        try {
            const asset = await createAsset(payload)
            setForm(emptyForm)
            setShowCreateForm(false)
            setCreatedMessage(`Asset ${asset.asset_tag} was registered.`)
            setPage(1)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setCreateError(requestError.message)
        } finally {
            setCreating(false)
        }
    }

    async function handleAssignAsset(event) {
        event.preventDefault()

        if (!assigningAssetId || !selectedEmployeeId) return

        setAssigning(true)
        setAssignmentError('')
        setAssignedMessage('')

        try {
            const assignment = await assignAsset(
                assigningAssetId,
                Number(selectedEmployeeId),
            )

            const asset = assets.find((item) => item.id === assignment.asset_id)
            const employee = employees.find(
                (item) => item.id === assignment.employee_id,
            )

            setAssignedMessage(
                `${asset?.asset_tag ?? 'Asset'} assigned to ${employee?.first_name ?? 'employee'} ${employee?.last_name ?? ''}.`,
            )
            setAssigningAssetId(null)
            setSelectedEmployeeId('')
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setAssignmentError(requestError.message)
        } finally {
            setAssigning(false)
        }
    }

    async function handleReturnAsset(event) {
        event.preventDefault()

        if (!returningAssignmentId || !returnReason.trim()) return

        setReturning(true)
        setReturnError('')
        setReturnedMessage('')

        try {
            const asset = assets.find(
                (item) => item.current_assignment?.id === returningAssignmentId,
            )

            await returnAsset(returningAssignmentId, returnReason.trim())

            setReturnedMessage(
                `${asset?.asset_tag ?? 'Asset'} was returned.`,
            )
            setReturningAssignmentId(null)
            setReturnReason('')
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setReturnError(requestError.message)
        } finally {
            setReturning(false)
        }
    }

    async function handleCreateTicket(event, asset) {
        event.preventDefault()

        if (!ticketDescription.trim()) return

        setCreatingTicket(true)
        setTicketError('')
        setTicketMessage('')

        try {
            await createTicket(asset.id, ticketDescription.trim())
            setTicketMessage(`Issue ticket created for ${asset.asset_tag}.`)
            setReportingAssetId(null)
            setTicketDescription('')
        } catch (requestError) {
            setTicketError(requestError.message)
        } finally {
            setCreatingTicket(false)
        }
    }

    async function handleRetireAsset(event, asset) {
        event.preventDefault()
        setSavingRetirement(true)
        setRetirementError('')
        setRetiredMessage('')

        try {
            await retireAsset(asset.id, retirementReason.trim())
            setRetiringAssetId(null)
            setRetirementReason('')
            setRetiredMessage(`${asset.asset_tag} was retired.`)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setRetirementError(requestError.message)
        } finally {
            setSavingRetirement(false)
        }
    }

    async function handleDeleteAsset(asset) {
        const confirmed = window.confirm(
            `Permanently delete ${asset.asset_tag}? This cannot be undone.`,
        )

        if (!confirmed) return

        setDeletingAssetId(asset.id)
        setDeleteError('')
        setDeleteMessage('')

        try {
            await deleteAsset(asset.id)
            setAssets((current) => current.filter((item) => item.id !== asset.id))
            setDeleteMessage(`${asset.asset_tag} was deleted.`)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setDeleteError(requestError.message)
        } finally {
            setDeletingAssetId(null)
        }
    }

    return (
        <div className="asset-page">
            <section className="form-card">
                <h1>Asset inventory</h1>
                <p className="intro">
                    Signed in as {user.first_name} {user.last_name}.
                </p>

                {error && <p className="notice error" role="alert">{error}</p>}
                {ticketMessage && <p className="notice" role="status">{ticketMessage}</p>}
                {ticketError && <p className="notice error" role="alert">{ticketError}</p>}

                {canCreateAssets && (
                    <a className="text-link" href="/employees">
                        Manage employees
                    </a>

                )}
                <a className="text-link" href="/tickets">
                    View tickets
                </a>

                <a className="text-link" href="/audit-logs">
                    View audit log
                </a>

                <a className="text-link" href="/roles">
                    Manage roles
                </a>

                {canCreateAssets && (
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                            setShowCreateForm((current) => !current)
                            setCreateError('')
                        }}
                    >
                        {showCreateForm ? 'Close form' : 'Register asset'}
                    </button>
                )}

                <button type="button" onClick={onSignOut} disabled={signingOut}>
                    {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
            </section>

            {showCreateForm && canCreateAssets && (
                <section className="form-card" aria-labelledby="register-asset-heading">
                    <h2 id="register-asset-heading">Register an asset</h2>

                    <form onSubmit={handleCreateAsset}>
                        <label className="field">
                            <span>Asset tag</span>
                            <input
                                name="asset_tag"
                                value={form.asset_tag}
                                onChange={handleFieldChange}
                                maxLength={50}
                                required
                            />
                        </label>

                        <label className="field">
                            <span>Type</span>
                            <input
                                name="type"
                                value={form.type}
                                onChange={handleFieldChange}
                                maxLength={100}
                                placeholder="Laptop, monitor, phone…"
                                required
                            />
                        </label>

                        <label className="field">
                            <span>Manufacturer</span>
                            <input
                                name="manufacturer"
                                value={form.manufacturer}
                                onChange={handleFieldChange}
                                maxLength={120}
                            />
                        </label>

                        <label className="field">
                            <span>Model</span>
                            <input
                                name="model"
                                value={form.model}
                                onChange={handleFieldChange}
                                maxLength={120}
                            />
                        </label>

                        <label className="field">
                            <span>Serial number</span>
                            <input
                                name="serial_number"
                                value={form.serial_number}
                                onChange={handleFieldChange}
                                maxLength={120}
                            />
                        </label>

                        {createError && (
                            <p className="notice error" role="alert">{createError}</p>
                        )}

                        <button type="submit" disabled={creating}>
                            {creating ? 'Registering…' : 'Save asset'}
                        </button>
                    </form>
                </section>
            )}

            <section className="form-card" aria-labelledby="assets-heading">
                <h2 id="assets-heading">Assets</h2>
                {assignedMessage && <p className="notice" role="status">{assignedMessage}</p>}
                {employeesError && <p className="notice error" role="alert">{employeesError}</p>}

                {createdMessage && <p className="notice" role="status">{createdMessage}</p>}
                {returnedMessage && <p className="notice" role="status">{returnedMessage}</p>}
                {retiredMessage && <p className="notice" role="status">{retiredMessage}</p>}
                {deleteMessage && <p className="notice" role="status">{deleteMessage}</p>}
                {deleteError && <p className="notice error" role="alert">{deleteError}</p>}

                <form onSubmit={applyAssetFilters}>
                    <label className="field">
                        <span>Search assets</span>
                        <input
                            type="search"
                            maxLength={100}
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Tag, type, manufacturer, model, or serial number"
                        />
                    </label>

                    <label className="field">
                        <span>Status</span>
                        <select
                            value={statusInput}
                            onChange={(event) => setStatusInput(event.target.value)}
                        >
                            <option value="">All statuses</option>
                            <option value="active">Active</option>
                            <option value="retired">Retired</option>
                        </select>
                    </label>

                    <button type="submit">Apply filters</button>
                </form>

                {loading ? (
                    <p role="status">Loading assets…</p>
                ) : loadError ? (
                    <p className="notice error" role="alert">{loadError}</p>
                ) : assets.length === 0 ? (
                    <p className="hint">No assets to display.</p>
                ) : (
                    <>
                        <ul className="asset-list">
                            {assets.map((asset) => (
                                <li className="asset-item" key={asset.id}>
                                    <h3>{asset.asset_tag}</h3>
                                    <a className="text-link" href={`/assets/${asset.id}`}>
                                        View details
                                    </a>
                                    <p>{asset.type}</p>
                                    <p>
                                        {[asset.manufacturer, asset.model].filter(Boolean).join(' ') || 'No make or model listed'}
                                    </p>
                                    <p>Status: {asset.status}</p>
                                    <p>
                                        Assigned to:{' '}
                                        {asset.current_assignment
                                            ? `${asset.current_assignment.employee.first_name} ${asset.current_assignment.employee.last_name}`
                                            : 'Unassigned'}
                                    </p>

                                    {asset.status === 'retired' && (
                                        <p>Retirement reason: {asset.retirement_reason || 'Not recorded'}</p>
                                    )}

                                    {canCreateAssets && asset.has_assignment_history === false && (
                                        <button
                                            type="button"
                                            className="secondary-button"
                                            onClick={() => handleDeleteAsset(asset)}
                                            disabled={deletingAssetId === asset.id}
                                        >
                                            {deletingAssetId === asset.id ? 'Deleting…' : 'Delete asset'}
                                        </button>
                                    )}

                                    {canCreateAssets && asset.status === 'active' && !asset.current_assignment && (
                                        retiringAssetId === asset.id ? (
                                            <form onSubmit={(event) => handleRetireAsset(event, asset)}>
                                                <label className="field">
                                                    <span>Reason for retiring this asset</span>
                                                    <textarea
                                                        value={retirementReason}
                                                        onChange={(event) => setRetirementReason(event.target.value)}
                                                        maxLength={1000}
                                                        required
                                                    />
                                                </label>

                                                {retirementError && (
                                                    <p className="notice error" role="alert">{retirementError}</p>
                                                )}

                                                <button
                                                    type="submit"
                                                    disabled={savingRetirement || !retirementReason.trim()}
                                                >
                                                    {savingRetirement ? 'Retiring…' : 'Confirm retirement'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={() => {
                                                        setRetiringAssetId(null)
                                                        setRetirementReason('')
                                                        setRetirementError('')
                                                    }}
                                                    disabled={savingRetirement}
                                                >
                                                    Cancel
                                                </button>
                                            </form>
                                        ) : (
                                            <button
                                                type="button"
                                                className="secondary-button"
                                                onClick={() => {
                                                    setRetiringAssetId(asset.id)
                                                    setRetirementReason('')
                                                    setRetirementError('')
                                                }}
                                            >
                                                Retire asset
                                            </button>
                                        )
                                    )}


                                    {asset.status === 'active' &&
                                        asset.current_assignment &&
                                        Number(asset.current_assignment.employee.id) === Number(user.id) && (
                                            reportingAssetId === asset.id ? (
                                                <form onSubmit={(event) => handleCreateTicket(event, asset)}>
                                                    <label className="field">
                                                        <span>Describe the issue</span>
                                                        <textarea
                                                            value={ticketDescription}
                                                            onChange={(event) => setTicketDescription(event.target.value)}
                                                            maxLength={2000}
                                                            required
                                                        />
                                                    </label>

                                                    <button type="submit" disabled={creatingTicket || !ticketDescription.trim()}>
                                                        {creatingTicket ? 'Sending…' : 'Submit issue report'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={() => {
                                                            setReportingAssetId(null)
                                                            setTicketDescription('')
                                                            setTicketError('')
                                                        }}
                                                        disabled={creatingTicket}
                                                    >
                                                        Cancel
                                                    </button>
                                                </form>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={() => {
                                                        setReportingAssetId(asset.id)
                                                        setTicketDescription('')
                                                        setTicketError('')
                                                        setTicketMessage('')
                                                    }}
                                                >
                                                    Report issue
                                                </button>
                                            )
                                        )}
                                    {canCreateAssets && asset.status === 'active' && !asset.current_assignment && (
                                        <>
                                            {assigningAssetId === asset.id ? (
                                                <form onSubmit={handleAssignAsset}>
                                                    <label className="field">
                                                        <span>Assign to employee</span>
                                                        <select
                                                            value={selectedEmployeeId}
                                                            onChange={(event) => setSelectedEmployeeId(event.target.value)}
                                                            required
                                                        >
                                                            <option value="">Choose an employee</option>
                                                            {employees.map((employee) => (
                                                                <option key={employee.id} value={employee.id}>
                                                                    {employee.first_name} {employee.last_name} ({employee.email})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>

                                                    {loadingEmployees && <p className="hint">Loading employees…</p>}
                                                    {assignmentError && (
                                                        <p className="notice error" role="alert">{assignmentError}</p>
                                                    )}
                                                    {!loadingEmployees && employees.length === 0 && (
                                                        <p className="hint">No active employees are available.</p>
                                                    )}

                                                    <button type="submit" disabled={assigning || loadingEmployees || employees.length === 0}>
                                                        {assigning ? 'Assigning…' : 'Confirm assignment'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={() => {
                                                            setAssigningAssetId(null)
                                                            setSelectedEmployeeId('')
                                                            setAssignmentError('')
                                                        }}
                                                        disabled={assigning}
                                                    >
                                                        Cancel
                                                    </button>
                                                </form>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={() => {
                                                        setAssigningAssetId(asset.id)
                                                        setSelectedEmployeeId('')
                                                        setAssignmentError('')
                                                        setAssignedMessage('')
                                                    }}
                                                >
                                                    Assign asset
                                                </button>
                                            )}
                                        </>
                                    )}

                                    {canCreateAssets && asset.current_assignment && (
                                        <>
                                            {returningAssignmentId === asset.current_assignment.id ? (
                                                <form onSubmit={handleReturnAsset}>
                                                    <label className="field">
                                                        <span>Reason for return</span>
                                                        <textarea
                                                            value={returnReason}
                                                            onChange={(event) => setReturnReason(event.target.value)}
                                                            maxLength={1000}
                                                            required
                                                        />
                                                    </label>

                                                    {returnError && (
                                                        <p className="notice error" role="alert">{returnError}</p>
                                                    )}

                                                    <button type="submit" disabled={returning || !returnReason.trim()}>
                                                        {returning ? 'Returning…' : 'Confirm return'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={() => {
                                                            setReturningAssignmentId(null)
                                                            setReturnReason('')
                                                            setReturnError('')
                                                        }}
                                                        disabled={returning}
                                                    >
                                                        Cancel
                                                    </button>
                                                </form>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={() => {
                                                        setReturningAssignmentId(asset.current_assignment.id)
                                                        setReturnReason('')
                                                        setReturnError('')
                                                        setReturnedMessage('')
                                                    }}
                                                >
                                                    Return asset
                                                </button>
                                            )}
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>

                        <div className="asset-pagination">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setPage((current) => current - 1)}
                                disabled={loading || meta.current_page <= 1}
                            >
                                Previous
                            </button>
                            <span>Page {meta.current_page} of {meta.last_page}</span>
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setPage((current) => current + 1)}
                                disabled={loading || meta.current_page >= meta.last_page}
                            >
                                Next
                            </button>
                        </div>
                    </>
                )}
            </section>
        </div>
    )
}