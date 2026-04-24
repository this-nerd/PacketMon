const frida = require('frida');

async function main() {
    const device = await frida.getLocalDevice();
    const pid = 48120;
    
    console.log(`Attaching to PID ${pid}...`);
    const session = await device.attach(pid);
    
    const scriptCode = `
        var ws2 = Module.load('ws2_32.dll');
        var getAddrInfoPtr = ws2.findExportByName('GetAddrInfoW');
        
        Interceptor.attach(getAddrInfoPtr, {
            onEnter: function(args) {
                var nodeName = args[0].isNull() ? null : args[0].readUtf16String();
                this.nodeName = nodeName;
                this.resPtr = args[3]; // ppResult
            },
            onLeave: function(retval) {
                if (retval.toInt32() === 0 && this.nodeName && !this.nodeName.includes('localhost')) {
                    var pAddrInfo = this.resPtr.readPointer();
                    if (!pAddrInfo.isNull()) {
                        // struct addrinfoW: int ai_flags, int ai_family, int ai_socktype, int ai_protocol, size_t ai_addrlen
                        // PWSTR ai_canonname, struct sockaddr *ai_addr, struct addrinfoW *ai_next
                        
                        // Windows uses ADDRINFOW
                        // 0: flags (4)
                        // 4: family (4)
                        // 8: socktype (4)
                        // 12: protocol (4)
                        // 16: addrlen (size_t -> 8 on x64)
                        // 24: canonname (ptr -> 8)
                        // 32: addr (ptr -> 8)
                        // 40: next (ptr -> 8)
                        
                        var family = pAddrInfo.add(4).readU32();
                        if (family === 2) { // AF_INET
                            var sockaddr = pAddrInfo.add(32).readPointer();
                            var port = sockaddr.add(2).readU16();
                            port = ((port & 0xFF) << 8) | ((port >> 8) & 0xFF);
                            
                            var ip1 = sockaddr.add(4).readU8();
                            var ip2 = sockaddr.add(5).readU8();
                            var ip3 = sockaddr.add(6).readU8();
                            var ip4 = sockaddr.add(7).readU8();
                            var ip = ip1 + '.' + ip2 + '.' + ip3 + '.' + ip4;
                            
                            send({ type: 'addrinfo', host: this.nodeName, ip: ip, port: port });
                            
                            // Rewrite to 127.0.0.1
                            sockaddr.add(4).writeU8(127);
                            sockaddr.add(5).writeU8(0);
                            sockaddr.add(6).writeU8(0);
                            sockaddr.add(7).writeU8(1);
                        }
                    }
                }
            }
        });
        send({ status: 'hooked GetAddrInfoW' });
    `;

    const script = await session.createScript(scriptCode);
    script.message.connect(message => { console.log('[Frida]', message.payload); });
    await script.load();
    
    console.log("Ready. Please Login in PokeMMO now.");
    // kept alive
}
main().catch(console.error);
