import * as crypto from 'crypto';
import * as fs from 'fs';

// Node's crypto allows ECDH using KeyObjects in v15+
const proxyPrivDer = fs.readFileSync('proxy.priv.der');

try {
    const proxyPrivKey = crypto.createPrivateKey({
        key: proxyPrivDer,
        format: 'der',
        type: 'pkcs8'
    });
    console.log("Loaded Proxy Private Key cleanly.");
    
    // Convert to ECDH directly
    const proxyEcdh = crypto.createECDH('prime256v1');
    // For setPrivateKey we need the raw 32 bytes.
    // Let's use crypto.diffieHellman directly.
    
    // Server Public Key
    const gsPubKeyB64 = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEtqx2myJz3ftlYWgd7cbNqf2t208itQMY7ouPNBDpQetbi7eXbEDxDDZy4Q9fMnI6mF5/D0qMdRd40SRXf0OS7Q==";
    const serverPubKey = crypto.createPublicKey({
        key: Buffer.from(gsPubKeyB64, 'base64'),
        format: 'der',
        type: 'spki'
    });
    
    const sharedSecret = crypto.diffieHellman({ privateKey: proxyPrivKey, publicKey: serverPubKey });
    console.log("Derived Shared Secret Successfully! Length:", sharedSecret.length);
} catch (e: any) {
    console.error("Crypto error:", e.message);
}
