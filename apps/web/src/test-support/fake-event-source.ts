type Listener = (event: Event) => void;

export class FakeEventSource {
  static instances: Array<FakeEventSource> = [];

  readonly url: string;
  closed = false;
  private readonly listeners = new Map<string, Array<Listener>>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  static get open(): Array<FakeEventSource> {
    return FakeEventSource.instances.filter((instance) => !instance.closed);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close(): void {
    this.closed = true;
  }

  connect(): void {
    this.dispatch('open', new Event('open'));
  }

  fail(): void {
    this.dispatch('error', new Event('error'));
  }

  emit(type: string, data: string): void {
    this.dispatch(type, new MessageEvent(type, { data }));
  }

  private dispatch(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}
