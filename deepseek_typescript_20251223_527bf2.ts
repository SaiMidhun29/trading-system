import crypto from 'crypto';

const algorithm = 'aes-256-gcm';
const ivLength = 16;
const saltLength = 64;
const tagLength = 16;
const tagPosition = saltLength + ivLength;
const encryptedPosition = tagPosition + tagLength;

const getKey = (password: string) => {
  const key = process.env.ENCRYPTION_KEY || password;
  return crypto.createHash('sha256').update(key).digest();
};

export const encrypt = (text: string): string => {
  try {
    const iv = crypto.randomBytes(ivLength);
    const salt = crypto.randomBytes(saltLength);
    const key = getKey(process.env.ENCRYPTION_KEY!);
    
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    
    const encrypted = Buffer.concat([
      cipher.update(text, 'utf8'),
      cipher.final(),
    ]);
    
    const tag = cipher.getAuthTag();
    
    return Buffer.concat([salt, iv, tag, encrypted]).toString('base64');
  } catch (error) {
    console.error('Encryption error:', error);
    throw error;
  }
};

export const decrypt = (encryptedText: string): string => {
  try {
    const buffer = Buffer.from(encryptedText, 'base64');
    
    const salt = buffer.subarray(0, saltLength);
    const iv = buffer.subarray(saltLength, tagPosition);
    const tag = buffer.subarray(tagPosition, encryptedPosition);
    const encrypted = buffer.subarray(encryptedPosition);
    
    const key = getKey(process.env.ENCRYPTION_KEY!);
    
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(tag);
    
    return decipher.update(encrypted) + decipher.final('utf8');
  } catch (error) {
    console.error('Decryption error:', error);
    throw error;
  }
};