import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatSelect, MatSelectModule } from '@angular/material/select';
import { MatSelectInfiniteScrollModule } from './mat-select-infinite-scroll.module';

@Component({
  imports: [MatSelectModule, MatSelectInfiniteScrollModule],
  template: `
  <mat-select msInfiniteScroll [complete]="complete()" [loading]="loading()" [threshold]="threshold()"
              [debounceTime]="20" (infiniteScroll)="calls = calls + 1">
    @for (option of options(); track option) {
      <mat-option [value]="option">{{option}}</mat-option>
    }
  </mat-select>`,
})
class HostComponent {
  readonly complete = signal(false);
  readonly loading = signal(false);
  readonly threshold = signal('15%');
  calls = 0;
  readonly options = signal(Array.from({ length: 20 }, (_, i) => i));
}

describe('MatSelectInfiniteScrollDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let select: MatSelect;
  let panel: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    select = fixture.debugElement.query(By.directive(MatSelect)).componentInstance;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Use fixed panel measurements so these checks do not depend on Material CSS. */
  async function open() {
    select.open();
    fixture.detectChanges();
    // Opening and the initial geometry check run on consecutive timer turns.
    await vi.advanceTimersByTimeAsync(1);
    panel = select.panel.nativeElement;
    Object.defineProperties(panel, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 1000 },
      scrollTop: { configurable: true, writable: true, value: 900 },
    });
    fixture.componentInstance.calls = 0;
  }

  it('emits near the bottom after the debounce', async () => {
    await open();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(19);
    expect(fixture.componentInstance.calls).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(fixture.componentInstance.calls).toBe(1);
  });

  it('honors complete changes while open', async () => {
    await open();
    fixture.componentInstance.complete.set(true);
    fixture.detectChanges();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
  });

  it('honors loading changes and resumes after loading', async () => {
    await open();
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(fixture.componentInstance.calls).toBe(1);
  });

  it('honors threshold changes while open', async () => {
    await open();
    panel.scrollTop = 890;
    fixture.componentInstance.threshold.set('0px');
    fixture.detectChanges();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
    fixture.componentInstance.threshold.set('10px');
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(fixture.componentInstance.calls).toBe(1);
  });

  it('cancels initialization when immediately closed', async () => {
    select.open();
    fixture.detectChanges();
    select.close();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(50);
    expect(fixture.componentInstance.calls).toBe(0);
  });

  it('discards a pending scroll when closed', async () => {
    await open();
    panel.dispatchEvent(new Event('scroll'));
    select.close();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
  });

  it('discards a pending scroll when destroyed', async () => {
    await open();
    panel.dispatchEvent(new Event('scroll'));
    fixture.destroy();
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
  });

  it('does not listen to a panel after closing it', async () => {
    await open();
    const previousPanel = panel;
    select.close();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    previousPanel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(0);
  });

  it('uses the actual scroll height at a zero-pixel threshold', async () => {
    fixture.componentInstance.threshold.set('0px');
    fixture.detectChanges();
    await open();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(1);
  });

  /** Navigate through Material's keyboard handler, rather than setting its manager directly. */
  function highlightLastOption(): HTMLElement {
    const host = fixture.debugElement.query(By.directive(MatSelect)).nativeElement as HTMLElement;
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', keyCode: 35, bubbles: true }));
    fixture.detectChanges();
    expect(host.getAttribute('aria-activedescendant')).toBe(select.options.last.id);
    return host;
  }

  it('preserves the active option and selection when a page appends', async () => {
    select.value = 0;
    await open();
    const host = highlightLastOption();
    const activeId = select.options.last.id;
    // jsdom has no option layout. Model the bottom position after pressing End.
    panel.scrollTop = 900;
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i));
    fixture.detectChanges();
    panel.scrollTop = 0; // Simulate the overlay resetting its viewport after the append.
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(host.getAttribute('aria-activedescendant')).toBe(activeId);
    expect(select.value).toBe(0);
    expect(panel.scrollTop).toBe(900);
  });

  it('does not restore an old highlight over a deliberate selection change', async () => {
    select.value = 0;
    await open();
    const host = highlightLastOption();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i));
    fixture.detectChanges();
    select.value = 5;
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(host.getAttribute('aria-activedescendant')).toBe(select.options.get(5)!.id);
    expect(select.value).toBe(5);
  });

  it('discards the pending highlight when options are replaced', async () => {
    select.value = 0;
    await open();
    const host = highlightLastOption();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i));
    fixture.detectChanges();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i + 100));
    select.value = 100;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(host.getAttribute('aria-activedescendant')).toBe(select.options.first.id);
    expect(select.value).toBe(100);
  });

  it('discards the pending highlight when closed before the append settles', async () => {
    select.value = 0;
    await open();
    highlightLastOption();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i));
    fixture.detectChanges();
    select.close();
    await vi.advanceTimersByTimeAsync(0);
    select.open();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    const host = fixture.debugElement.query(By.directive(MatSelect)).nativeElement as HTMLElement;
    expect(host.getAttribute('aria-activedescendant')).toBe(select.options.first.id);
  });

  it('does not override an application scroll reset when options are replaced', async () => {
    await open();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i + 100));
    fixture.detectChanges();
    panel.scrollTop = 0;
    await vi.advanceTimersByTimeAsync(0);
    expect(panel.scrollTop).toBe(0);
  });

  it('checks a same-count replacement without toggling completion', async () => {
    await open();
    Object.defineProperty(panel, 'scrollHeight', { configurable: true, value: 100 });
    panel.scrollTop = 0;
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(1);

    fixture.componentInstance.loading.set(true);
    fixture.componentInstance.options.set(Array.from({ length: 20 }, (_, i) => i + 100));
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(fixture.componentInstance.calls).toBe(1);
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(fixture.componentInstance.calls).toBe(2);
    expect(fixture.componentInstance.complete()).toBe(false);
  });

  it('does not automatically retry when a request leaves the options unchanged', async () => {
    await open();
    panel.dispatchEvent(new Event('scroll'));
    await vi.advanceTimersByTimeAsync(25);
    expect(fixture.componentInstance.calls).toBe(1);

    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(fixture.componentInstance.calls).toBe(1);
  });

  it('discards a pending append anchor when the options are replaced', async () => {
    await open();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i));
    fixture.detectChanges();
    fixture.componentInstance.options.set(Array.from({ length: 30 }, (_, i) => i + 100));
    fixture.detectChanges();
    panel.scrollTop = 0;
    await vi.advanceTimersByTimeAsync(0);
    expect(panel.scrollTop).toBe(0);
  });
});
