import { useEffect, useState } from 'react'
import { getAsset, getAssetAssignmentHistory } from '../authApi'
import '../App.css'

export default function AssetDetailPage({ assetId, user }) {
    const [asset, setAsset] = useState(null)
    const [history, setHistory] = useState([])
    const [historyMeta, setHistoryMeta] = useState(null)
    const [page, setPage] = useState(1)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const canViewHistory = user.roles?.includes('asset_manager') ?? false

    useEffect(() => {
        let active = true

        async function loadAssetDetails() {
            setLoading(true)
            setError('')

            try {
                const assetData = await getAsset(assetId)
                if (!active) return
                setAsset(assetData)

                if (canViewHistory) {
                    const historyResult = await getAssetAssignmentHistory(assetId, page)
                    if (!active) return
                    setHistory(historyResult.data)
                    setHistoryMeta(historyResult.meta)
                }
            } catch (requestError) {
                if (active) setError(requestError.message)
            } finally {
                if (active) setLoading(false)
            }
        }

        loadAssetDetails()

        return () => {
            active = false
        }
    }, [assetId, page, canViewHistory])

    return (
        <section className="form-card">
            <h1>Asset details</h1>
            <a className="text-link" href="/">Back to assets</a>

            {loading ? (
                <p role="status">Loading asset details…</p>
            ) : error ? (
                <p className="notice error" role="alert">{error}</p>
            ) : asset ? (
                <>
                    <h2>{asset.asset_tag} — {asset.type}</h2>
                    <p>Status: {asset.status}</p>
                    <p>Manufacturer: {asset.manufacturer || 'Not provided'}</p>
                    <p>Model: {asset.model || 'Not provided'}</p>
                    <p>Serial number: {asset.serial_number || 'Not provided'}</p>
                    <p>
                        Currently assigned to:{' '}
                        {asset.current_assignment
                            ? `${asset.current_assignment.employee.first_name} ${asset.current_assignment.employee.last_name}`
                            : 'Unassigned'}
                    </p>

                    {canViewHistory && (
                        <>
                            <h2>Assignment history</h2>

                            {history.length === 0 ? (
                                <p className="hint">No assignment history for this asset.</p>
                            ) : (
                                <ul className="asset-list">
                                    {history.map((assignment) => (
                                        <li className="asset-item" key={assignment.id}>
                                            <p>
                                                Assigned to: {assignment.employee.first_name} {assignment.employee.last_name}
                                            </p>
                                            <p>Assigned: {new Date(assignment.assigned_at).toLocaleString()}</p>
                                            <p>
                                                Returned:{' '}
                                                {assignment.returned_at
                                                    ? new Date(assignment.returned_at).toLocaleString()
                                                    : 'Not returned'}
                                            </p>
                                            {assignment.return_reason && (
                                                <p>Return reason: {assignment.return_reason}</p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {historyMeta && historyMeta.last_page > 1 && (
                                <div className="asset-pagination">
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => setPage((current) => current - 1)}
                                        disabled={page <= 1}
                                    >
                                        Previous
                                    </button>
                                    <span>Page {historyMeta.current_page} of {historyMeta.last_page}</span>
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => setPage((current) => current + 1)}
                                        disabled={page >= historyMeta.last_page}
                                    >
                                        Next
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </>
            ) : null}
        </section>
    )
}