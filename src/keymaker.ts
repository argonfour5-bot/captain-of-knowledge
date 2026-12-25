import forge from 'node-forge'
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
/** 28 letters picked evenly at random: about 160 bits. */
export function randomPassword(): string {
  let out = ''
  while (out.length < 28) for (const n of crypto.getRandomValues(new Uint8Array(40))) if (n < 224 && out.length < 28) out += ABC[n % 56]
  return out
}
/** An RSA key with its own certificate for 30 years, in one PKCS#12 file with the name "captain". Google asks for a certificate valid after 2033. */
export async function makeKey(bits = 3072): Promise<{ file: string; password: string }> {
  // The browser makes the key itself; forge only packs it.
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])
  const raw = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const key = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(forge.util.createBuffer(forge.util.binary.raw.encode(raw)))) as forge.pki.rsa.PrivateKey
  const cert = forge.pki.createCertificate(), who = [{ name: 'commonName', value: 'Captain of Knowledge' }]
  cert.publicKey = forge.pki.setRsaPublicKey(key.n, key.e)
  cert.serialNumber = '01' + forge.util.bytesToHex(forge.util.binary.raw.encode(crypto.getRandomValues(new Uint8Array(8))))
  cert.validity.notBefore = new Date(Date.now() - 86400000); cert.validity.notAfter = new Date(Date.now() + 30 * 365.25 * 86400000)
  cert.setSubject(who); cert.setIssuer(who); cert.sign(key, forge.md.sha256.create())
  const password = randomPassword()
  return { file: forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(key, [cert], password, { algorithm: 'aes256', friendlyName: 'captain', count: 100000 })).getBytes(), password }
}
