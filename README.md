# PacketMon 💥

PacketMon is a custom Node.js Man-in-the-Middle (MITM) proxy designed exclusively for analyzing, intercepting, and mapping the **PokeMMO** network protocol.

It was built as a reverse-engineering and security research tool to evaluate the server-side authority and anti-cheat mechanisms of the game.

## Features
- **Live Traffic Decryption:** Automatically handles the initial ECDH handshake to establish secure session keys, allowing real-time decryption and deep inspection of both RX and TX data streams.
- **Protocol Dictionary:** Includes `packet_dict.json`, a comprehensive, manually mapped dictionary of the game's network protocol, including:
  - World movement and map loading
  - NPC interactions and Shop transactions
  - PC Box storage and entity manipulation
  - Intricate Battle Action sequences and HP/Stat updates
- **Injection Framework:** Includes a clean pipeline in `proxy.ts` to intercept packets, mutate their bytes on the fly, and forward the spoofed data to test for client-server desync vulnerabilities.

## What we learned (Security Teardown)
During our research we tested numerous exploit vectors mimicking classic MMO vulnerabilities. The PokeMMO backend proved to be highly resilient, strictly enforcing server-side authority:
* **Movement / Pathing:** Encounters and coordinates are driven by server calculations. Coordinate spoofing triggers an immediate `RX 0x11` Position Sync to rubberband the cheater back to reality.
* **Shop / Economy:** UI balance injections (`RX 0x0C`) are cosmetic. The server authoritative ledger strictly validations transaction values and successfully mitigates Packet Storms (race conditions) to prevent item duplication.
* **Battle Mechanics:** Move Selection (`TX 0x32`) sends the raw Move ID. However, the server actively validates the packet against the Pokémon's true moveset, discarding unlearned (illegal) moves without crashing.
* **PC Storage:** Box deposit mechanisms (`TX 0x09`) utilize robust database locks/transactions, rendering duplication via packet-flooding ineffective.

## Quick Start
You must have [Node.js](https://nodejs.org/) installed to run this proxy.

1. **Clone the Repository**
   ```bash
   git clone https://github.com/this-nerd/PacketMon.git
   cd PacketMon/server
   ```
2. **Install Dependencies**
   ```bash
   npm install
   ```
3. **Launch the Proxy**
   ```bash
   npm run dev
   ```
   *The proxy will spin up and listen for the game client on the local ports.*

4. **Connect the Client**
   You will need to manually redirect your PokeMMO game client's connection IPs to target `127.0.0.1` (localhost) so that the proxy can intercept the initial connection packet.

## Modifying Packets
If you want to inject or spoof data, open `server/proxy.ts` and locate the `processClientBuffer` or `processTargetBuffer` methods. 

You can intercept and mutate packets before they are forwarded by checking the Opcode ID (`packetData[0]`) and modifying the payload buffer!

```typescript
// Example: Intercepting a packet
if (id === 0x32) {
    console.log(`Intercepted Battle Action!`);
    packetData = Buffer.from(packetData); 
    // Mutate the packet payload bytes here
}
this.forwardToTarget(packetData);
```

---
*Disclaimer: This tool was built for educational purposes and security testing. Attempting to manipulate traffic on live servers violates Terms of Service.*
