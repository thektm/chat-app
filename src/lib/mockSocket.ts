import { EventEmitter } from 'events';

export class MockSocket extends EventEmitter {
  private channel: BroadcastChannel | null = null;
  private connected = false;

  connect() {
    if (this.connected) return;
    this.channel = new BroadcastChannel('chat-app');
    this.channel.onmessage = (event) => {
      const { type, data } = event.data;
      this.emit(type, data);
    };
    this.connected = true;
    console.log('MockSocket connected');
  }

  disconnect() {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.connected = false;
    this.removeAllListeners();
    console.log('MockSocket disconnected');
  }

  send(type: string, data: any) {
    if (!this.connected || !this.channel) return;
    // Simulate server response
    setTimeout(() => {
      switch (type) {
        case 'message.send':
          // Simulate received
          this.channel!.postMessage({ type: 'message.received', data: { ...data, status: 'delivered' } });
          // Simulate read if other user
          setTimeout(() => {
            this.channel!.postMessage({ type: 'message.read', data: { chatId: data.chatId, userId: data.senderId === '1' ? '2' : '1' } });
          }, 1000);
          break;
        case 'message.read':
          // Broadcast read
          this.channel!.postMessage({ type: 'message.read', data });
          break;
        case 'typing.start':
          this.channel!.postMessage({ type: 'typing.start', data });
          break;
        case 'typing.stop':
          this.channel!.postMessage({ type: 'typing.stop', data });
          break;
        default:
          break;
      }
    }, Math.random() * 500 + 200); // Simulate latency
  }

  on(event: string, listener: (...args: any[]) => void): this {
    super.on(event, listener);
    return this;
  }

  off(event: string, listener: (...args: any[]) => void): this {
    super.off(event, listener);
    return this;
  }
}