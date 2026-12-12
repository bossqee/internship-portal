const crypto = require('crypto');
const bcrypt = require('bcrypt');
const config = require('../config/env');

const BCRYPT_ROUNDS = 10;
const INVITE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

async function hashSecret(plain) {
  return bcrypt.hash(String(plain), BCRYPT_ROUNDS);
}

async function verifySecret(plain, hash) {
  return bcrypt.compare(String(plain), hash);
}

function getEncryptionKey() {
  const keyBuf = Buffer.from(config.nationalIdEncKey, 'hex');
  if (keyBuf.length !== 32) {
    throw new Error('NATIONAL_ID_ENC_KEY must be a 64-character hex string (32 bytes)');
  }
  return keyBuf;
}

/**
 * Encrypt 13-digit Thai National ID using AES-256-GCM for VARBINARY storage.
 * Layout: [12-byte IV][16-byte AuthTag][Ciphertext]
 */
function encryptNationalId(nationalId) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(nationalId), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]);
}

function decryptNationalId(encryptedBuf) {
  if (!encryptedBuf) return null;
  const buf = Buffer.isBuffer(encryptedBuf) ? encryptedBuf : Buffer.from(encryptedBuf);
  if (buf.length < 29) {
    throw new Error('Invalid encrypted national ID payload');
  }
  const key = getEncryptionKey();
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ciphertext = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/**
 * Generate an 8-character crypto-random uppercase invite code without 0/O/1/I.
 */
function generateInviteCode() {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

module.exports = {
  hashSecret,
  verifySecret,
  encryptNationalId,
  decryptNationalId,
  generateInviteCode,
};
