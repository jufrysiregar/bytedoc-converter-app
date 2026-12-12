/**
 * The creator's public identity, in one place so the black footer and the
 * About page can never drift apart. Nothing here is private: no date of birth,
 * no phone number, only what is already published on the profiles.
 */
export const CREATOR = {
  name: 'M. Juffri Siregar, S. Kom',
  /* study years, rendered after the translated programme name (ASCII hyphen only) */
  eduYears: '2019 - 2023',
  location: 'Medan, North Sumatra, Indonesia',
  email: 'mjuffrisiregar@gmail.com',
  github: 'https://github.com/jufrysiregar',
  linkedin: 'https://www.linkedin.com/in/mjuffrisiregar/',
  portfolio: 'https://mjs-portofolio.vercel.app/',
}

/** External links always open safely in a new tab. */
export const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' }
