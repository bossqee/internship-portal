const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const config = require('../config/env');

/**
 * Pluggable file storage adapter supporting local disk during development
 * and Cloud Object Storage (S3/R2/Cloudinary) in production via STORAGE_DRIVER.
 */
async function saveFile(folder, buffer, ext) {
  const safeFolder = String(folder).replace(/[^a-zA-Z0-9_-]/g, '');
  const normalizedExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const filename = `${crypto.randomUUID()}${normalizedExt}`;
  const key = `${safeFolder}/${filename}`;

  if (config.storage.driver === 'local') {
    const targetDir = path.join(config.storage.localUploadDir, safeFolder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), buffer);
    return {
      key,
      url: `${config.storage.publicBaseUrl}/uploads/${key}`,
    };
  }

  if (config.storage.driver === 'cloud') {
    const { endpoint, bucket, key: accessKey, secret } = config.storage.cloud;
    if (!endpoint || !bucket || !accessKey || !secret) {
      throw new Error(
        'STORAGE_DRIVER=cloud requires CLOUD_STORAGE_ENDPOINT, CLOUD_STORAGE_BUCKET, CLOUD_STORAGE_KEY, and CLOUD_STORAGE_SECRET'
      );
    }
    throw new Error('Cloud Object Storage upload client is not wired yet; configure S3/R2 SDK adapter before enabling STORAGE_DRIVER=cloud');
  }

  throw new Error(`Unsupported STORAGE_DRIVER: ${config.storage.driver}`);
}

async function deleteFileByUrl(fileUrl) {
  if (!fileUrl || config.storage.driver !== 'local') return;
  const match = /\/uploads\/(resumes|signatures)\/([^/?#]+)/i.exec(String(fileUrl));
  if (!match) return;
  const folder = match[1];
  const safeName = path.basename(match[2]);
  if (!safeName) return;
  const targetPath = path.join(config.storage.localUploadDir, folder, safeName);
  try {
    await fs.unlink(targetPath);
  } catch (err) {
    if (err && err.code !== 'ENOENT') {
      throw err;
    }
  }
}

module.exports = {
  saveFile,
  deleteFileByUrl,
};
