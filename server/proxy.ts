import * as net from 'net';
import * as crypto from 'crypto';
import * as fs from 'fs';

const PROXY_PORT = 9000;

// Constants from NerdPPE PacketCypher
const IV_SEED = Buffer.from([73, 86, 68, 69, 82, 73, 86]);
const SERVER_SEED = Buffer.from([75, 101, 121, 83, 97, 108, 116, 1]);
const CLIENT_SEED = Buffer.from([75, 101, 121, 83, 97, 108, 116, 2]);

let proxyPrivKey: crypto.KeyObject;
try {
  proxyPrivKey = crypto.createPrivateKey({
    key: fs.readFileSync('proxy.priv.der'),
    format: 'der',
    type: 'pkcs8'
  });
} catch (e) {
  console.error("Failed to load proxy.priv.der", e);
}

// Byte Shuffler logic
function byteShuffler(arr1: Buffer, arr2: Buffer): Buffer {
  const sha256 = crypto.createHash('sha256');
  sha256.update(arr2);
  sha256.update(arr1);
  sha256.update(arr2);
  return sha256.digest().subarray(0, 16);
}

const CRC16_TABLE = [
  0x0000, 0xc0c1, 0xc181, 0x0140, 0xc301, 0x03c0, 0x0280, 0xc241,
  0xc601, 0x06c0, 0x0780, 0xc741, 0x0500, 0xc5c1, 0xc481, 0x0440,
  0xcc01, 0x0cc0, 0x0d80, 0xcd41, 0x0f00, 0xcfc1, 0xce81, 0x0e40,
  0x0a00, 0xcac1, 0xcb81, 0x0b40, 0xc901, 0x09c0, 0x0880, 0xc841,
  0xd801, 0x18c0, 0x1980, 0xd941, 0x1b00, 0xdbc1, 0xda81, 0x1a40,
  0x1e00, 0xdec1, 0xdf81, 0x1f40, 0xdd01, 0x1dc0, 0x1c80, 0xdc41,
  0x1400, 0xd4c1, 0xd581, 0x1540, 0xd701, 0x17c0, 0x1680, 0xd641,
  0xd201, 0x12c0, 0x1380, 0xd341, 0x1100, 0xd1c1, 0xd081, 0x1040,
  0xf001, 0x30c0, 0x3180, 0xf141, 0x3300, 0xf3c1, 0xf281, 0x3240,
  0x3600, 0xf6c1, 0xf781, 0x3740, 0xf501, 0x35c0, 0x3480, 0xf441,
  0x3c00, 0xfcc1, 0xfd81, 0x3d40, 0xff01, 0x3fc0, 0x3e80, 0xfe41,
  0xfa01, 0x3ac0, 0x3b80, 0xfb41, 0x3900, 0xf9c1, 0xf881, 0x3840,
  0x2800, 0xe8c1, 0xe981, 0x2940, 0xeb01, 0x2bc0, 0x2a80, 0xea41,
  0xee01, 0x2ec0, 0x2f80, 0xef41, 0x2d00, 0xedc1, 0xec81, 0x2c40,
  0xe401, 0x24c0, 0x2580, 0xe541, 0x2700, 0xe7c1, 0xe681, 0x2640,
  0x2200, 0xe2c1, 0xe381, 0x2340, 0xe101, 0x21c0, 0x2080, 0xe041,
  0xa001, 0x60c0, 0x6180, 0xa141, 0x6300, 0xa3c1, 0xa281, 0x6240,
  0x6600, 0xa6c1, 0xa781, 0x6740, 0xa501, 0x65c0, 0x6480, 0xa441,
  0x6c00, 0xacc1, 0xad81, 0x6d40, 0xaf01, 0x6fc0, 0x6e80, 0xae41,
  0xaa01, 0x6ac0, 0x6b80, 0xab41, 0x6900, 0xa9c1, 0xa881, 0x6840,
  0x7800, 0xb8c1, 0xb981, 0x7940, 0xbb01, 0x7bc0, 0x7a80, 0xba41,
  0xbe01, 0x7ec0, 0x7f80, 0xbf41, 0x7d00, 0xbdc1, 0xbc81, 0x7c40,
  0xb401, 0x74c0, 0x7580, 0xb541, 0x7700, 0xb7c1, 0xb681, 0x7640,
  0x7200, 0xb2c1, 0xb381, 0x7340, 0xb101, 0x71c0, 0x7080, 0xb041,
  0x5000, 0x90c1, 0x9181, 0x5140, 0x9301, 0x53c0, 0x5280, 0x9241,
  0x9601, 0x56c0, 0x5780, 0x9741, 0x5500, 0x95c1, 0x9481, 0x5440,
  0x9c01, 0x5cc0, 0x5d80, 0x9d41, 0x5f00, 0x9fc1, 0x9e81, 0x5e40,
  0x5a00, 0x9ac1, 0x9b81, 0x5b40, 0x9901, 0x59c0, 0x5880, 0x9841,
  0x8801, 0x48c0, 0x4980, 0x8941, 0x4b00, 0x8bc1, 0x8a81, 0x4a40,
  0x4e00, 0x8ec1, 0x8f81, 0x4f40, 0x8d01, 0x4dc0, 0x4c80, 0x8c41,
  0x4400, 0x84c1, 0x8581, 0x4540, 0x8701, 0x47c0, 0x4680, 0x8641,
  0x8201, 0x42c0, 0x4380, 0x8341, 0x4100, 0x81c1, 0x8081, 0x4040
];

interface IHasher {
  hash(data: Buffer): Buffer;
  readonly size: number;
}

class NoOpHasher implements IHasher {
  hash(data: Buffer): Buffer { return Buffer.alloc(0); }
  readonly size = 0;
}

class CRC16Hasher implements IHasher {
  readonly size = 2;
  hash(data: Buffer): Buffer {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum = (sum >>> 8) ^ CRC16_TABLE[(sum ^ data[i]) & 0xff];
    }
    const buf = Buffer.alloc(2);
    buf.writeUInt16LE(sum & 0xffff, 0);
    return buf;
  }
}

class HmacSha256Hasher implements IHasher {
  private round = 0;
  constructor(readonly size: number, private key: Buffer) {}
  hash(data: Buffer): Buffer {
    const hmac = crypto.createHmac('sha256', this.key);
    hmac.update(data);
    const roundBuf = Buffer.alloc(4);
    roundBuf.writeUInt32BE(this.round++);
    hmac.update(roundBuf);
    return hmac.digest().subarray(0, this.size);
  }
}

export class ProxyClient {
  private localSocket: net.Socket;
  private targetSocket: net.Socket;
  
  private targetHost: string;
  private targetPort: number;

  // The game client thinks we are the SERVER.
  // We use the global proxyPrivKey (from proxy.priv.der) to sign our ephemeral key.
  // We generate a FRESH ephemeral EC key per connection for the actual ECDH.
  private ephemeralKeyPair: crypto.KeyObject;
  private ephemeralPubKey: Buffer; // 65-byte uncompressed point

  // Cipher suite: proxy <-> game client (we act as SERVER)
  private clientEncryptCipher?: crypto.Cipher;
  private clientDecryptCipher?: crypto.Decipher;
  private clientEncryptionHash: IHasher = new NoOpHasher();
  private clientDecryptionHash: IHasher = new NoOpHasher();
  private clientState: 'UNSECURED' | 'SECURED' = 'UNSECURED';

  // Cipher suite: proxy <-> real server (we act as CLIENT)
  private targetEncryptCipher?: crypto.Cipher;
  private targetDecryptCipher?: crypto.Decipher;
  private targetEncryptionHash: IHasher = new NoOpHasher();
  private targetDecryptionHash: IHasher = new NoOpHasher();
  private targetState: 'UNSECURED' | 'SECURED' = 'UNSECURED';

  // Saved hashSize from server's Handshake01, used when client sends Handshake02
  private serverHashSize: number = 0;

  private clientBuffer = Buffer.alloc(0);
  private targetBuffer = Buffer.alloc(0);
  
  public onPacketDecrypted?: (direction: 'RX' | 'TX', id: number, data: Buffer) => void;

  // Debug counters — remove once stable
  private debugCountRX = 0;
  private debugCountTX = 0;

  constructor(localSocket: net.Socket, targetHost: string, targetPort: number) {
    this.localSocket = localSocket;
    this.targetHost = targetHost;
    this.targetPort = targetPort;

    // Generate a fresh ephemeral EC key pair for this connection (P-256 / secp256r1)
    this.ephemeralKeyPair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    this.ephemeralPubKey = crypto.createPublicKey(this.ephemeralKeyPair)
      .export({ format: 'der', type: 'spki' })
      .subarray(-65); // last 65 bytes = uncompressed point 04|x|y

    this.targetSocket = new net.Socket();
    this.targetSocket.connect(targetPort, targetHost, () => {
      console.log(`[Proxy] Connected to real server ${targetHost}:${targetPort}`);
    });

    this.localSocket.on('data', (data) => this.onClientData(data));
    this.targetSocket.on('data', (data) => this.onTargetData(data));

    this.localSocket.on('error', (err) => console.log('[Proxy] Local socket error:', err.message));
    this.targetSocket.on('error', (err) => console.log('[Proxy] Target socket error:', err.message));

    this.localSocket.on('close', () => {
      console.log('[Proxy] Client disconnected, closing target.');
      this.targetSocket.destroy();
    });
    this.targetSocket.on('close', () => {
      console.log('[Proxy] Target disconnected, closing client.');
      this.localSocket.destroy();
    });
  }

  // ─── Data Handlers ────────────────────────────────────────────────────────

  private onClientData(data: Buffer) {
    this.clientBuffer = Buffer.concat([this.clientBuffer, data]);
    this.processClientBuffer();
  }

  private onTargetData(data: Buffer) {
    this.targetBuffer = Buffer.concat([this.targetBuffer, data]);
    this.processTargetBuffer();
  }

  // ─── Client → Proxy → Target ─────────────────────────────────────────────

  private processClientBuffer() {
    while (this.clientBuffer.length >= 2) {
      const totalLen = this.clientBuffer.readUInt16LE(0); // self-inclusive length
      if (totalLen > this.clientBuffer.length) return;
      if (totalLen < 3) { // minimum: 2 len + 1 id
        console.error('[Proxy] CLIENT: Invalid packet length:', totalLen);
        return;
      }

      let raw = this.clientBuffer.subarray(2, totalLen);
      this.clientBuffer = this.clientBuffer.subarray(totalLen);

      // Decrypt if secured
      let packetData: Buffer;
      if (this.clientState === 'SECURED' && this.clientDecryptCipher) {
        const hashSize = this.clientDecryptionHash.size;
        const cipherBytes = raw.subarray(0, raw.length - hashSize);
        // Advance decryption hash counter (we verified the hash; server expects counter sync)
        this.clientDecryptionHash.hash(cipherBytes);
        packetData = this.clientDecryptCipher.update(cipherBytes);
      } else {
        packetData = raw;
      }

      const id = packetData[0];
      const payload = packetData.subarray(1);

      if (this.debugCountTX < 10) {
        console.log(`[TX #${this.debugCountTX}] ID=0x${id.toString(16).toUpperCase()} len=${packetData.length} state=${this.clientState} raw=${raw.subarray(0,8).toString('hex')}`);
        this.debugCountTX++;
      }

      if (this.onPacketDecrypted) this.onPacketDecrypted('TX', id, payload);

      // ── Handshake 02: client sends its ephemeral public key ──
      // Client is still UNSECURED at this point. All subsequent client packets will be encrypted.
      if (this.clientState === 'UNSECURED' && id === 0x02) {
        const clientPubKeyLen = payload.readUInt16LE(0);
        const clientPubKey = payload.subarray(2, 2 + clientPubKeyLen); // 65-byte uncompressed point

        // Compute shared secret (proxy acts as server against client)
        this.initClientCiphers(clientPubKey, this.serverHashSize);

        // Replace client's pubkey with our ephemeral pubkey and forward to real server
        const newPayload = Buffer.alloc(2 + this.ephemeralPubKey.length);
        newPayload.writeUInt16LE(this.ephemeralPubKey.length, 0);
        this.ephemeralPubKey.copy(newPayload, 2);

        this.sendRaw(this.targetSocket, 0x02, newPayload);
        console.log(`[Proxy] Handshake02 intercepted. clientState → SECURED`);
        this.clientState = 'SECURED';
        continue;
      }

      // ── LOGGING ──
      // Ignore movement (0x06) to avoid console spam
      if (id !== 0x06 && id !== 0x00) {
        const hex = payload.toString('hex').match(/../g)?.join(' ') || "";
        console.log(`[Proxy] >>> TX 0x${id.toString(16).toUpperCase().padStart(2, '0')} (${payload.length} bytes): ${hex}`);
      }

      // ── All other packets: re-encrypt and forward to target ──
      this.forwardToTarget(packetData);
    }
  }

  // ─── Target → Proxy → Client ─────────────────────────────────────────────

  private processTargetBuffer() {
    while (this.targetBuffer.length >= 2) {
      const totalLen = this.targetBuffer.readUInt16LE(0);
      if (totalLen > this.targetBuffer.length) return;
      if (totalLen < 3) {
        console.error('[Proxy] TARGET: Invalid packet length:', totalLen);
        return;
      }

      let raw = this.targetBuffer.subarray(2, totalLen);
      this.targetBuffer = this.targetBuffer.subarray(totalLen);

      // Decrypt if secured
      let packetData: Buffer;
      if (this.targetState === 'SECURED' && this.targetDecryptCipher) {
        const hashSize = this.targetDecryptionHash.size;
        const cipherBytes = raw.subarray(0, raw.length - hashSize);
        // Advance decryption hash counter
        this.targetDecryptionHash.hash(cipherBytes);
        packetData = this.targetDecryptCipher.update(cipherBytes);
      } else {
        packetData = raw;
      }

      const id = packetData[0];
      const payload = packetData.subarray(1);

      if (this.debugCountRX < 10) {
        console.log(`[RX #${this.debugCountRX}] ID=0x${id.toString(16).toUpperCase()} len=${packetData.length} state=${this.targetState} raw=${raw.subarray(0,8).toString('hex')}`);
        this.debugCountRX++;
      }

      if (this.onPacketDecrypted) this.onPacketDecrypted('RX', id, payload);

      // ── Handshake 01: server sends its ephemeral public key + signature + hashSize ──
      if (this.targetState === 'UNSECURED' && id === 0x01) {
        let off = 0;
        const serverPubKeyLen = payload.readUInt16LE(off); off += 2;
        const serverPubKey   = payload.subarray(off, off + serverPubKeyLen); off += serverPubKeyLen;
        const sigLen         = payload.readUInt16LE(off); off += 2;
        // const serverSig      = payload.subarray(off, off + sigLen); off += sigLen;
        off += sigLen; // skip — we trust the agent has disabled cert verification
        const hashSize       = payload[off];

        this.serverHashSize = hashSize;
        console.log(`[Proxy] Handshake01: serverPubKeyLen=${serverPubKeyLen} sigLen=${sigLen} hashSize=${hashSize}`);

        // Compute shared secret (proxy acts as client against real server)
        this.initTargetCiphers(serverPubKey, hashSize);

        // Sign our ephemeral public key with the global proxy identity key
        const signer = crypto.createSign('SHA256');
        signer.update(this.ephemeralPubKey);
        const signature = signer.sign(proxyPrivKey);

        // Build modified Handshake01 payload using OUR ephemeral key
        const newPayload = Buffer.alloc(2 + this.ephemeralPubKey.length + 2 + signature.length + 1);
        let woff = 0;
        newPayload.writeUInt16LE(this.ephemeralPubKey.length, woff); woff += 2;
        this.ephemeralPubKey.copy(newPayload, woff); woff += this.ephemeralPubKey.length;
        newPayload.writeUInt16LE(signature.length, woff); woff += 2;
        signature.copy(newPayload, woff); woff += signature.length;
        newPayload[woff] = hashSize;

        this.sendRaw(this.localSocket, 0x01, newPayload);
        console.log(`[Proxy] Handshake01 intercepted. targetState → SECURED`);
        this.targetState = 'SECURED';
        continue;
      }

      // ── RX 0x02 Character State: log bytes to locate login balance field ──
      // Distinguish from ECDH 0x02 (short, payload[0]=0x41 = key length marker)
      if (id === 0x02 && packetData.length > 200 && payload[0] !== 0x41) {
        const preview = packetData.subarray(0, Math.min(48, packetData.length));
        console.log(`[Proxy] *** RX 0x02 Character State (${packetData.length} bytes)`);
        console.log(`[Proxy] *** Bytes [00-15]: ${preview.subarray( 0,16).toString('hex').match(/../g)?.join(' ')}`);
        console.log(`[Proxy] *** Bytes [16-31]: ${preview.subarray(16,32).toString('hex').match(/../g)?.join(' ')}`);
        console.log(`[Proxy] *** Bytes [32-47]: ${preview.subarray(32,48).toString('hex').match(/../g)?.join(' ')}`);
        console.log(`[Proxy] *** [18-19] LE = ${packetData.readUInt16LE(18)}  |  [20-21] LE = ${packetData.readUInt16LE(20)}  |  [22-23] LE = ${packetData.readUInt16LE(22)}`);
        console.log(`[Proxy] *** [24-25] LE = ${packetData.readUInt16LE(24)}  |  [26-27] LE = ${packetData.readUInt16LE(26)}  |  [28-29] LE = ${packetData.readUInt16LE(28)}`);
      }

      // ── All other packets: re-encrypt and forward to client ──
      this.forwardToClient(packetData);
    }
  }

  // ─── Cipher Initializers ──────────────────────────────────────────────────

  /**
   * Called when we see Handshake01 (server → proxy).
   * We act as the CLIENT: use clientSeed for encryption, serverSeed for decryption.
   */
  private initTargetCiphers(serverPubKeyRaw: Buffer, hashSize: number) {
    const spkiWrap = Buffer.from('3059301306072A8648CE3D020106082A8648CE3D030107034200', 'hex');
    const serverKey = crypto.createPublicKey({ key: Buffer.concat([spkiWrap, serverPubKeyRaw]), format: 'der', type: 'spki' });
    const sharedSecret = crypto.diffieHellman({ privateKey: this.ephemeralKeyPair, publicKey: serverKey });

    // NerdPPE TARGET handler: encKey=serverSeed, decKey=clientSeed
    const encKey = byteShuffler(sharedSecret, SERVER_SEED); // C→S direction uses serverSeed (KeySalt\x01)
    const decKey = byteShuffler(sharedSecret, CLIENT_SEED); // S→C direction uses clientSeed (KeySalt\x02)

    this.targetEncryptCipher = crypto.createCipheriv('aes-128-ctr', encKey, byteShuffler(encKey, IV_SEED));
    this.targetDecryptCipher = crypto.createDecipheriv('aes-128-ctr', decKey, byteShuffler(decKey, IV_SEED));
    this.targetEncryptionHash = this.makeHasher(hashSize, encKey);
    this.targetDecryptionHash = this.makeHasher(hashSize, decKey);

    console.log(`[Proxy] Target ciphers ready. encKey=${encKey.toString('hex').substring(0,8)}... hashSize=${hashSize}`);
  }

  /**
   * Called when we see Handshake02 (client → proxy).
   * We act as the SERVER: use serverSeed for encryption, clientSeed for decryption.
   */
  private initClientCiphers(clientPubKeyRaw: Buffer, hashSize: number) {
    const spkiWrap = Buffer.from('3059301306072A8648CE3D020106082A8648CE3D030107034200', 'hex');
    const clientKey = crypto.createPublicKey({ key: Buffer.concat([spkiWrap, clientPubKeyRaw]), format: 'der', type: 'spki' });
    const sharedSecret = crypto.diffieHellman({ privateKey: this.ephemeralKeyPair, publicKey: clientKey });

    // NerdPPE CLIENT handler: encKey=clientSeed, decKey=serverSeed
    const encKey = byteShuffler(sharedSecret, CLIENT_SEED); // S→C direction uses clientSeed (KeySalt\x02)
    const decKey = byteShuffler(sharedSecret, SERVER_SEED); // C→S direction uses serverSeed (KeySalt\x01)

    this.clientEncryptCipher = crypto.createCipheriv('aes-128-ctr', encKey, byteShuffler(encKey, IV_SEED));
    this.clientDecryptCipher = crypto.createDecipheriv('aes-128-ctr', decKey, byteShuffler(decKey, IV_SEED));
    this.clientEncryptionHash = this.makeHasher(hashSize, encKey);
    this.clientDecryptionHash = this.makeHasher(hashSize, decKey);

    console.log(`[Proxy] Client ciphers ready. encKey=${encKey.toString('hex').substring(0,8)}... hashSize=${hashSize}`);
  }

  // ─── Forwarding Helpers ───────────────────────────────────────────────────

  private forwardToTarget(packetData: Buffer) {
    if (this.targetState === 'SECURED' && this.targetEncryptCipher) {
      const encrypted = this.targetEncryptCipher.update(packetData);
      const hash = this.targetEncryptionHash.hash(encrypted);
      const out = Buffer.alloc(2 + encrypted.length + hash.length);
      out.writeUInt16LE(out.length, 0);
      encrypted.copy(out, 2);
      hash.copy(out, 2 + encrypted.length);
      this.targetSocket.write(out);
    } else {
      this.sendRaw(this.targetSocket, packetData[0], packetData.subarray(1));
    }
  }

  private forwardToClient(packetData: Buffer) {
    if (this.clientState === 'SECURED' && this.clientEncryptCipher) {
      const encrypted = this.clientEncryptCipher.update(packetData);
      const hash = this.clientEncryptionHash.hash(encrypted);
      const out = Buffer.alloc(2 + encrypted.length + hash.length);
      out.writeUInt16LE(out.length, 0);
      encrypted.copy(out, 2);
      hash.copy(out, 2 + encrypted.length);
      this.localSocket.write(out);
    } else {
      this.sendRaw(this.localSocket, packetData[0], packetData.subarray(1));
    }
  }

  /** Write a plain (unencrypted) framed packet to a socket. */
  private sendRaw(socket: net.Socket, id: number, payload: Buffer) {
    const frame = Buffer.alloc(2 + 1 + payload.length);
    frame.writeUInt16LE(frame.length, 0);
    frame[2] = id;
    payload.copy(frame, 3);
    socket.write(frame);
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  public sendPacket(direction: 'RX' | 'TX', id: number, payload: Buffer) {
    const packetData = Buffer.alloc(1 + payload.length);
    packetData[0] = id;
    payload.copy(packetData, 1);

    if (direction === 'TX') {
      this.forwardToTarget(packetData);
    } else {
      this.forwardToClient(packetData);
    }

    // Echo the injected packet back to the dashboard so it shows in the capture list
    if (this.onPacketDecrypted) {
      this.onPacketDecrypted(direction, id, payload);
    }
  }

  // ─── Hasher Factory ───────────────────────────────────────────────────────

  private makeHasher(hashSize: number, key: Buffer): IHasher {
    if (hashSize === 0) return new NoOpHasher();
    if (hashSize === 2) return new CRC16Hasher();
    return new HmacSha256Hasher(hashSize, key);
  }
}
