/**
 * Google Drive Picker integration, fully client-side.
 *
 * Requires two build-time env vars (see .env.example):
 *   VITE_GOOGLE_CLIENT_ID  OAuth client ID (Web application) from Google Cloud Console
 *   VITE_GOOGLE_API_KEY    API key with "Google Drive API" enabled
 * The OAuth client must list the app origin in "Authorized JavaScript origins"
 * (e.g. http://localhost:5173 and the Vercel domain).
 *
 * Selected files are downloaded straight from Google into browser memory
 * (Blob/File objects), they never pass through any ByteDoc server, because
 * there isn't one.
 */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY || ''

export const driveConfigured = Boolean(CLIENT_ID && API_KEY)
export const driveMissingKeys = () =>
  [!CLIENT_ID && 'VITE_GOOGLE_CLIENT_ID', !API_KEY && 'VITE_GOOGLE_API_KEY'].filter(Boolean)

function loadScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-src="${src}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)))
      if (existing.dataset.loaded === 'true') resolve()
      return
    }
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.dataset.src = src
    s.onload = () => {
      s.dataset.loaded = 'true'
      resolve()
    }
    s.onerror = () => reject(new Error(`Failed to load ${src}`))
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v)
    document.head.appendChild(s)
  })
}

let gapiPromise = null
function loadGapi() {
  if (!gapiPromise) {
    gapiPromise = loadScript('https://apis.google.com/js/api.js').then(
      () =>
        new Promise((resolve, reject) => {
          if (!window.gapi) return reject(new Error('gapi did not load'))
          window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('picker failed to load')) })
        })
    )
  }
  return gapiPromise
}

let tokenClient = null
let cachedToken = null
let tokenExpires = 0

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpires - 60_000) return cachedToken
  await loadScript('https://accounts.google.com/gsi/client')
  if (!window.google?.accounts?.oauth2) throw new Error('Google Identity Services did not load')
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      callback: () => {},
    })
  }
  return new Promise((resolve, reject) => {
    tokenClient.callback = (resp) => {
      if (resp.error) return reject(new Error(`Google authorization failed: ${resp.error}`))
      cachedToken = resp.access_token
      tokenExpires = Date.now() + (resp.expires_in || 3600) * 1000
      resolve(resp.access_token)
    }
    try {
      tokenClient.requestAccessToken({ prompt: cachedToken ? '' : 'consent' })
    } catch (e) {
      reject(e)
    }
  })
}

function pickWithPicker(token) {
  return new Promise((resolve, reject) => {
    const { PickerBuilder, ViewId, Action } = window.google.picker
    const builder = new PickerBuilder()
      .setOAuthToken(token)
      .setDeveloperKey(API_KEY)
      .setTitle('Select files from Google Drive')
      .addView(ViewId.DOCS)
      .addView(ViewId.DOCS_IMAGES)
      .setOrigin(window.location.origin)
      .setCallback((data) => {
        if (data.action === Action.CANCEL) {
          builder.setVisible(false)
          return resolve([])
        }
        if (data.action === Action.PICKED) {
          const docs = (data.docs || []).map((d) => ({ id: d.id, name: d.name, mimeType: d.mimeType }))
          builder.setVisible(false)
          resolve(docs)
        }
      })
    const picker = builder.build()
    try {
      picker.setVisible(true)
    } catch (e) {
      reject(e)
    }
  })
}

async function downloadDoc({ id, name, mimeType }, token) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`Drive download failed for "${name}" (${res.status})`)
  const blob = await res.blob()
  const filename = name || `drive-${id}`
  const withExt = /\.[a-z0-9]{2,5}$/i.test(filename) ? filename : `${filename}.${(mimeType || 'bin').split('/').pop()}`
  return new File([blob], withExt, { type: mimeType || blob.type || 'application/octet-stream' })
}

/**
 * Opens the Drive picker and resolves with real File objects.
 * Throws a descriptive Error when the integration is not configured.
 */
export async function pickDriveFiles() {
  if (!driveConfigured) {
    const err = new Error(`Google Drive is not configured yet (missing ${driveMissingKeys().join(' & ')}).`)
    err.code = 'DRIVE_NOT_CONFIGURED'
    throw err
  }
  await loadGapi()
  const token = await getAccessToken()
  const docs = await pickWithPicker(token)
  if (!docs.length) return []
  return Promise.all(docs.map((d) => downloadDoc(d, token)))
}
