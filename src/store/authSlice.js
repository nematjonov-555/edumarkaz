import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, setToken, getToken } from '../lib/api.js'
import { markAppLockActive } from '../lib/appLock.js'
import { isStandaloneApp } from '../lib/appEnvironment.js'

export const bootstrapAuth = createAsyncThunk('auth/bootstrap', async () => {
  let ownerExists = false
  try {
    const status = await api('/public/status')
    ownerExists = Boolean(status.ownerExists)
  } catch {
    /* keep fallback */
  }
  if (!getToken()) return { account: null, ownerExists }
  try {
    const data = await api('/auth/me')
    return { account: data.account, ownerExists }
  } catch {
    setToken('')
    return { account: null, ownerExists }
  }
})

export const login = createAsyncThunk('auth/login', async ({ login, password, persistent }) => {
  const data = await api('/auth/login', {
    method: 'POST',
    body: { login, password, persistent: persistent === undefined ? isStandaloneApp() : Boolean(persistent) }
  })
  if (data.twoFactorRequired) {
    return {
      twoFactorRequired: true,
      challengeId: data.challengeId,
      method: data.method === 'password' ? 'password' : 'totp',
      account: null
    }
  }
  setToken(data.token)
  if (data.account?.user?.id) markAppLockActive(data.account.user.id)
  return { twoFactorRequired: false, account: data.account }
})

export const verifyLoginTwoFactor = createAsyncThunk('auth/verifyLoginTwoFactor', async ({ challengeId, code }) => {
  const data = await api('/auth/login/2fa', { method: 'POST', body: { challengeId, code } })
  setToken(data.token)
  if (data.account?.user?.id) markAppLockActive(data.account.user.id)
  return data.account
})

export const registerOwner = createAsyncThunk('auth/registerOwner', async (payload) => {
  const data = await api('/auth/register-owner', { method: 'POST', body: { ...payload, persistent: isStandaloneApp() } })
  setToken(data.token)
  if (data.account?.user?.id) markAppLockActive(data.account.user.id)
  return data.account
})

export const registerFree = createAsyncThunk('auth/registerFree', async (payload) => {
  const data = await api('/auth/register-free', { method: 'POST', body: { ...payload, persistent: isStandaloneApp() } })
  setToken(data.token)
  if (data.account?.user?.id) markAppLockActive(data.account.user.id)
  return data.account
})

export const refreshMe = createAsyncThunk('auth/refreshMe', async () => {
  if (!getToken()) return null
  const data = await api('/auth/me')
  return data.account
})

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    if (getToken()) await api('/auth/logout', { method: 'POST' })
  } catch {
    /* local logout still works */
  }
  setToken('')
  return null
})

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    booted: false,
    loading: false,
    account: null,
    ownerExists: false,
    error: null
  },
  reducers: {
    setAccount(state, action) {
      state.account = action.payload
    },
    setOwnerExists(state, action) {
      state.ownerExists = action.payload
    },
    clearError(state) {
      state.error = null
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.pending, (state) => {
        state.loading = true
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.loading = false
        state.booted = true
        state.account = action.payload.account
        state.ownerExists = action.payload.ownerExists
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.loading = false
        state.booted = true
      })
      .addCase(login.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false
        if (action.payload?.account) {
          state.account = action.payload.account
          state.ownerExists = true
        }
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })
      .addCase(verifyLoginTwoFactor.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(verifyLoginTwoFactor.fulfilled, (state, action) => {
        state.loading = false
        state.account = action.payload
        state.ownerExists = true
      })
      .addCase(verifyLoginTwoFactor.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })
      .addCase(registerOwner.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(registerOwner.fulfilled, (state, action) => {
        state.loading = false
        state.account = action.payload
        state.ownerExists = true
      })
      .addCase(registerOwner.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })
      .addCase(registerFree.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(registerFree.fulfilled, (state, action) => {
        state.loading = false
        state.account = action.payload
      })
      .addCase(registerFree.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })
      .addCase(refreshMe.fulfilled, (state, action) => {
        if (action.payload) state.account = action.payload
      })
      .addCase(logout.fulfilled, (state) => {
        state.account = null
      })
  }
})

export const { setAccount, setOwnerExists, clearError } = authSlice.actions
export default authSlice.reducer
