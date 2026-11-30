import { useEffect, useState } from 'react'
import '../App.css'
import { createRole, deleteRole, getRoles, updateRole } from '../authApi'

const emptyForm = {
    name: '',
    description: '',
    mfa_required: false,
    permission_ids: [],
}

export default function RolesPage() {
    const [roles, setRoles] = useState([])
    const [permissions, setPermissions] = useState([])
    const [form, setForm] = useState(emptyForm)
    const [editingRoleId, setEditingRoleId] = useState(null)
    const [showRoleForm, setShowRoleForm] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [reloadKey, setReloadKey] = useState(0)
    const [deletingRoleId, setDeletingRoleId] = useState(null)

    useEffect(() => {
        let active = true

        setLoading(true)
        setError('')

        getRoles()
            .then((result) => {
                if (!active) return
                setRoles(result.roles)
                setPermissions(result.permissions)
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
    }, [reloadKey])

    function openCreateForm() {
        setEditingRoleId(null)
        setForm(emptyForm)
        setError('')
        setMessage('')
        setShowRoleForm(true)
    }

    function startEditing(role) {
        setEditingRoleId(role.id)
        setForm({
            name: role.name,
            description: role.description ?? '',
            mfa_required: role.mfa_required,
            permission_ids: role.permissions.map((permission) => permission.id),
        })
        setError('')
        setMessage('')
        setShowRoleForm(true)
    }

    function closeForm() {
        setEditingRoleId(null)
        setForm(emptyForm)
        setError('')
        setShowRoleForm(false)
    }

    function togglePermission(permissionId) {
        setForm((current) => {
            const selected = current.permission_ids.includes(permissionId)

            return {
                ...current,
                permission_ids: selected
                    ? current.permission_ids.filter((id) => id !== permissionId)
                    : [...current.permission_ids, permissionId],
            }
        })
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setSaving(true)
        setError('')
        setMessage('')

        const payload = {
            name: form.name.trim(),
            description: form.description.trim() || null,
            mfa_required: form.mfa_required,
            permission_ids: form.permission_ids,
        }

        try {
            if (editingRoleId) {
                await updateRole(editingRoleId, payload)
                setMessage('Role updated.')
            } else {
                await createRole(payload)
                setMessage('Role created.')
            }

            setEditingRoleId(null)
            setForm(emptyForm)
            setShowRoleForm(false)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setSaving(false)
        }
    }

    async function handleDeleteRole(role) {
        if (!window.confirm(`Delete the custom role "${role.name}"?`)) {
            return
        }

        setDeletingRoleId(role.id)
        setError('')
        setMessage('')

        try {
            await deleteRole(role.id)

            if (editingRoleId === role.id) {
                setEditingRoleId(null)
                setForm(emptyForm)
                setShowRoleForm(false)
            }

            setMessage(`Role "${role.name}" was deleted.`)
            setReloadKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setDeletingRoleId(null)
        }
    }

    return (
        <section className="form-card">
            <h1>Role and permission management</h1>
            <a className="text-link" href="/">Back to assets</a>

            {message && <p className="notice" role="status">{message}</p>}
            {error && <p className="notice error" role="alert">{error}</p>}

            {!showRoleForm && (
                <button type="button" onClick={openCreateForm}>
                    Create custom role
                </button>
            )}

            {showRoleForm && (
                <>
                    <h2>{editingRoleId ? 'Edit custom role' : 'Create custom role'}</h2>

                    <form onSubmit={handleSubmit}>
                        <label className="field">
                            <span>Role name</span>
                            <input
                                value={form.name}
                                onChange={(event) =>
                                    setForm((current) => ({
                                        ...current,
                                        name: event.target.value,
                                    }))
                                }
                                maxLength={120}
                                required
                            />
                        </label>

                        <label className="field">
                            <span>Description</span>
                            <textarea
                                value={form.description}
                                onChange={(event) =>
                                    setForm((current) => ({
                                        ...current,
                                        description: event.target.value,
                                    }))
                                }
                                maxLength={1000}
                                rows={3}
                            />
                        </label>

                        <label className="checkbox-field">
                            <input
                                type="checkbox"
                                checked={form.mfa_required}
                                onChange={(event) =>
                                    setForm((current) => ({
                                        ...current,
                                        mfa_required: event.target.checked,
                                    }))
                                }
                            />
                            <span>Require MFA for users with this role</span>
                        </label>

                        <h3>Permissions</h3>

                        {permissions.map((permission) => (
                            <label className="checkbox-field" key={permission.id}>
                                <input
                                    type="checkbox"
                                    checked={form.permission_ids.includes(permission.id)}
                                    onChange={() => togglePermission(permission.id)}
                                />
                                <span>
                                    <strong>{permission.code}</strong>
                                    {permission.description && ` — ${permission.description}`}
                                </span>
                            </label>
                        ))}

                        <button type="submit" disabled={saving}>
                            {saving
                                ? 'Saving…'
                                : editingRoleId
                                    ? 'Save role'
                                    : 'Create role'}
                        </button>

                        <button
                            type="button"
                            className="secondary-button"
                            onClick={closeForm}
                            disabled={saving}
                        >
                            Cancel
                        </button>
                    </form>
                </>
            )}

            <h2>Existing roles</h2>

            {loading ? (
                <p role="status">Loading roles…</p>
            ) : (
                <ul className="asset-list">
                    {roles.map((role) => (
                        <li className="asset-item" key={role.id}>
                            <h3>
                                {role.name} {role.is_system ? '(built-in)' : ''}
                            </h3>
                            <p>{role.description || 'No description'}</p>
                            <p>MFA required: {role.mfa_required ? 'Yes' : 'No'}</p>
                            <p>Users assigned: {role.users_count}</p>
                            <p>
                                Permissions:{' '}
                                {role.permissions.length
                                    ? role.permissions
                                        .map((permission) => permission.code)
                                        .join(', ')
                                    : 'None'}
                            </p>

                            {!role.is_system && (
                                <div>
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => startEditing(role)}
                                    >
                                        Edit role
                                    </button>

                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => handleDeleteRole(role)}
                                        disabled={deletingRoleId === role.id || role.users_count > 0}
                                        title={
                                            role.users_count > 0
                                                ? 'Remove this role from all employees before deleting it.'
                                                : undefined
                                        }
                                    >
                                        {deletingRoleId === role.id ? 'Deleting…' : 'Delete role'}
                                    </button>
                                </div>


                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}