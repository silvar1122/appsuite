function getCookie(name) {
    const prefix = `${name}=`
    const cookie = document.cookie
        .split('; ')
        .find((item) => item.startsWith(prefix))

    return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : ''
}

function errorMessage(response, data, fallback) {
    if (response.status === 403 && data?.code === 'mfa_setup_required') {
        window.dispatchEvent(new Event('appsuite:mfa-setup-required'))
        return 'MFA setup is required before continuing.'
    }
    if (response.status === 429) {
        return 'Too many attempts. Please wait and try again.'
    }

    if (response.status === 422) {
        return Object.values(data?.errors ?? {}).flat()[0] ?? fallback
    }

    return data?.message ?? fallback
}

async function postJson(path, payload) {
    const csrfResponse = await fetch('/sanctum/csrf-cookie', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    const csrfToken = getCookie('XSRF-TOKEN')

    if (!csrfResponse.ok || !csrfToken) {
        throw new Error('Could not start a secure session. Please try again.')
    }

    const response = await fetch(path, {
        method: 'POST',
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify(payload),
    })

    const data = await response.json().catch(() => null)

    return { response, data }
}

async function getJson(path, fallback) {
    const response = await fetch(path, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    const data = await response.json().catch(() => null)

    if (!response.ok) {
        throw new Error(errorMessage(response, data, fallback))
    }

    return data
}

async function patchJson(path, payload) {
    const csrfResponse = await fetch('/sanctum/csrf-cookie', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    const csrfToken = getCookie('XSRF-TOKEN')

    if (!csrfResponse.ok || !csrfToken) {
        throw new Error('Could not start a secure session. Please try again.')
    }

    const response = await fetch(path, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify(payload),
    })

    const data = await response.json().catch(() => null)

    return { response, data }
}

async function putJson(path, payload) {
    const csrfResponse = await fetch('/sanctum/csrf-cookie', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    const csrfToken = getCookie('XSRF-TOKEN')

    if (!csrfResponse.ok || !csrfToken) {
        throw new Error('Could not start a secure session. Please try again.')
    }

    const response = await fetch(path, {
        method: 'PUT',
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify(payload),
    })

    const data = await response.json().catch(() => null)

    return { response, data }
}

async function deleteJson(path) {
    const csrfResponse = await fetch('/sanctum/csrf-cookie', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    const csrfToken = getCookie('XSRF-TOKEN')

    if (!csrfResponse.ok || !csrfToken) {
        throw new Error('Could not start a secure session. Please try again.')
    }

    const response = await fetch(path, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': csrfToken,
        },
    })

    const data = await response.json().catch(() => null)

    return { response, data }
}

export async function getCurrentUser() {
    const response = await fetch('/api/user', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    })

    if (response.status === 401) {
        //not authorized
        return null
    }

    const data = await response.json().catch(() => null)

    if (!response.ok) {
        throw new Error(data?.message ?? 'Could not load the current session.')
    }

    return data
}

export async function getAssets(page = 1, { search = '', status = '' } = {}) {
    const params = new URLSearchParams({ page: String(page) })

    if (search) params.set('search', search)
    if (status) params.set('status', status)

    const result = await getJson(
        `/api/assets?${params.toString()}`,
        'Could not load assets.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The asset list response was invalid.')
    }

    return result
}

export async function createAsset(asset) {
    const { response, data } = await postJson('/api/assets', asset)

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not register the asset.'))
    }

    if (!data?.data) {
        throw new Error('The asset response was invalid.')
    }

    return data.data
}

export async function getAsset(assetId) {
    const result = await getJson(
        `/api/assets/${encodeURIComponent(assetId)}`,
        'Could not load the asset.',
    )

    if (!result?.data) {
        throw new Error('The asset response was invalid.')
    }

    return result.data
}

export async function getAssetAssignmentHistory(assetId, page = 1) {
    const result = await getJson(
        `/api/assets/${encodeURIComponent(assetId)}/assignments?page=${encodeURIComponent(page)}`,
        'Could not load the asset assignment history.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The assignment history response was invalid.')
    }

    return result
}

export async function retireAsset(assetId, retirementReason) {
    const { response, data } = await postJson(
        `/api/assets/${encodeURIComponent(assetId)}/retire`,
        { retirement_reason: retirementReason },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not retire the asset.'))
    }

    if (!data?.data) {
        throw new Error('The asset response was invalid.')
    }

    return data.data
}

export async function deleteAsset(assetId) {
    const { response, data } = await deleteJson(
        `/api/assets/${encodeURIComponent(assetId)}`,
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not delete the asset.'))
    }

    return data
}

export async function getEmployees(page = 1) {
    const result = await getJson(
        `/api/employees?page=${encodeURIComponent(page)}`,
        'Could not load employees.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The employee list response was invalid.')
    }

    return result
}

export async function assignAsset(assetId, employeeId) {
    const { response, data } = await postJson(
        `/api/assets/${encodeURIComponent(assetId)}/assignments`,
        { employee_id: employeeId },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not assign the asset.'))
    }

    if (!data?.data) {
        throw new Error('The assignment response was invalid.')
    }

    return data.data
}

export async function returnAsset(assignmentId, returnReason) {
    const { response, data } = await patchJson(
        `/api/assignments/${encodeURIComponent(assignmentId)}/return`,
        { return_reason: returnReason },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not return the asset.'))
    }

    if (!data?.data) {
        throw new Error('The return response was invalid.')
    }

    return data.data
}

export async function getAuditLogs(page = 1) {
    const result = await getJson(
        `/api/audit-logs?page=${encodeURIComponent(page)}`,
        'Could not load audit logs.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The audit log response was invalid.')
    }

    return result
}

export async function getTickets(page = 1, { search = '', status = '' } = {}) {
    const params = new URLSearchParams({ page: String(page) })

    if (search) params.set('search', search)
    if (status) params.set('status', status)

    const result = await getJson(
        `/api/tickets?${params.toString()}`,
        'Could not load tickets.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The ticket list response was invalid.')
    }

    return result
}

export async function getTicketsForAsset(assetId, page = 1) {
    const result = await getJson(
        `/api/tickets?asset_id=${encodeURIComponent(assetId)}&page=${encodeURIComponent(page)}`,
        'Could not load tickets for this asset.',
    )

    if (!Array.isArray(result?.data) || !result?.meta) {
        throw new Error('The asset ticket response was invalid.')
    }

    return result
}

export async function createTicket(assetId, description) {
    const { response, data } = await postJson(
        `/api/assets/${encodeURIComponent(assetId)}/tickets`,
        { description },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not create the ticket.'))
    }

    if (!data?.data) {
        throw new Error('The ticket response was invalid.')
    }

    return data.data
}

export async function closeTicket(ticketId, resolutionRemark) {
    const { response, data } = await patchJson(
        `/api/tickets/${encodeURIComponent(ticketId)}/close`,
        { resolution_remark: resolutionRemark },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not close the ticket.'))
    }

    if (!data?.data) {
        throw new Error('The ticket response was invalid.')
    }

    return data.data
}

export async function startTicket(ticketId) {
    const { response, data } = await patchJson(
        `/api/tickets/${encodeURIComponent(ticketId)}/start`,
        {},
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not start the ticket.'))
    }

    if (!data?.data) {
        throw new Error('The ticket response was invalid.')
    }

    return data.data
}

export async function createEmployee(employee) {
    const { response, data } = await postJson('/api/employees', employee)

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not create the employee.'))
    }

    if (!data?.data) {
        throw new Error('The employee response was invalid.')
    }

    return {
        employee: data.data,
        passwordSetupEmailSent: data.password_setup_email_sent,
    }
}

export async function updateEmployee(employeeId, changes) {
    const { response, data } = await patchJson(
        `/api/employees/${encodeURIComponent(employeeId)}`,
        changes,
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not update the employee.'))
    }

    if (!data?.data) {
        throw new Error('The employee response was invalid.')
    }

    return data.data
}

export async function deactivateEmployee(employeeId) {
    const { response, data } = await postJson(
        `/api/employees/${encodeURIComponent(employeeId)}/deactivate`,
        {},
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not deactivate the employee.'))
    }

    if (!data?.data) {
        throw new Error('The employee response was invalid.')
    }

    return data.data
}

export async function activateEmployee(employeeId) {
    const { response, data } = await postJson(
        `/api/employees/${encodeURIComponent(employeeId)}/activate`,
        {},
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not activate the employee.'))
    }

    if (!data?.data) {
        throw new Error('The employee response was invalid.')
    }

    return data.data
}

export async function resendEmployeeInvitation(employeeId) {
    const { response, data } = await postJson(
        `/api/employees/${encodeURIComponent(employeeId)}/resend-invitation`,
        {},
    )

    if (!response.ok) {
        throw new Error(
            errorMessage(response, data, 'Could not resend the activation invitation.'),
        )
    }

    return data
}

export async function getRoles() {
    const result = await getJson('/api/roles', 'Could not load roles.')

    if (!Array.isArray(result?.data?.roles) || !Array.isArray(result?.data?.permissions)) {
        throw new Error('The roles response was invalid.')
    }

    return result.data
}

export async function createRole(role) {
    const { response, data } = await postJson('/api/roles', role)

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not create the role.'))
    }

    return data.data
}

export async function updateRole(roleId, role) {
    const { response, data } = await putJson(
        `/api/roles/${encodeURIComponent(roleId)}`,
        role,
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not update the role.'))
    }

    return data.data
}

export async function deleteRole(roleId) {
    const { response, data } = await deleteJson(
        `/api/roles/${encodeURIComponent(roleId)}`,
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not delete the role.'))
    }

    return data
}

export async function updateEmployeeRoles(employeeId, roleIds) {
    const { response, data } = await putJson(
        `/api/employees/${encodeURIComponent(employeeId)}/roles`,
        { role_ids: roleIds },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not update employee roles.'))
    }

    return data.data
}

export async function signIn(email, password) {
    const { response, data } = await postJson('/login', { email, password })

    if (response.status === 204 || data?.two_factor === true) {
        return { challengeRequired: true, user: null }
    }

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Sign-in failed.'))
    }

    const user = await getCurrentUser()

    if (!user) {
        throw new Error('Sign-in did not establish a session. Please try again.')
    }

    return { challengeRequired: false, user }
}

async function completeTwoFactorChallenge(payload) {
    const { response, data } = await postJson('/two-factor-challenge', payload)

    if (response.redirected) {
        throw new Error('Your sign-in challenge expired. Please sign in again.')
    }

    if (response.status !== 204) {
        throw new Error(errorMessage(response, data, 'The authentication code was not accepted.'))
    }

    const user = await getCurrentUser()

    if (!user) {
        throw new Error('Authentication is still pending. Please try again.')
    }

    return user
}

export async function submitTwoFactorCode(code) {
    return completeTwoFactorChallenge({ code })
}

export async function submitTwoFactorRecoveryCode(recoveryCode) {
    return completeTwoFactorChallenge({ recovery_code: recoveryCode })
}

export async function signOut() {
    const { response, data } = await postJson('/logout', {})

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not sign out.'))
    }
}

export async function confirmPassword(password) {
    const { response, data } = await postJson('/user/confirm-password', {
        password,
    })

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Password confirmation failed.'))
    }
}

export async function enableTwoFactor() {
    const { response, data } = await postJson('/user/two-factor-authentication', {})

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not start MFA setup.'))
    }
}

export async function getTwoFactorSetup() {
    const [qrData, secretData] = await Promise.all([
        getJson('/user/two-factor-qr-code', 'Could not load the QR code.'),
        getJson('/user/two-factor-secret-key', 'Could not load the manual setup key.'),
    ])

    if (!qrData?.svg || !secretData?.secretKey) {
        throw new Error('MFA setup details are unavailable. Please try again.')
    }

    return {
        qrSvg: qrData.svg,
        secretKey: secretData.secretKey,
    }
}

export async function confirmTwoFactor(code) {
    const { response, data } = await postJson(
        '/user/confirmed-two-factor-authentication',
        { code },
    )

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'The authentication code was not accepted.'))
    }
}

export async function getRecoveryCodes() {
    const codes = await getJson(
        '/user/two-factor-recovery-codes',
        'Could not load recovery codes.',
    )

    if (!Array.isArray(codes)) {
        throw new Error('Recovery codes are unavailable. Please try again.')
    }

    return codes
}

export async function requestPasswordReset(email) {
    const { response, data } = await postJson('/forgot-password', { email })

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not request a password reset.'))
    }

    return data?.status ?? 'If the address is registered, a password reset email will be sent.'
}

export async function getDepartments() {
    const result = await getJson(
        '/api/departments',
        'Could not load departments.',
    )

    if (!Array.isArray(result?.data)) {
        throw new Error('The department list response was invalid.')
    }

    return result.data
}

export async function createDepartment(name) {
    const { response, data } = await postJson('/api/departments', { name })

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not create the department.'))
    }

    if (!data?.data?.id || !data?.data?.name) {
        throw new Error('The department response was invalid.')
    }

    return data.data
}

export async function getLocations() {
    const result = await getJson(
        '/api/locations',
        'Could not load locations.',
    )

    if (!Array.isArray(result?.data)) {
        throw new Error('The location list response was invalid.')
    }

    return result.data
}

export async function createLocation(name) {
    const { response, data } = await postJson('/api/locations', { name })

    if (!response.ok) {
        throw new Error(errorMessage(response, data, 'Could not create the location.'))
    }

    if (!data?.data?.id || !data?.data?.name) {
        throw new Error('The location response was invalid.')
    }

    return data.data
}