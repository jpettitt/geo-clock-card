// Visual card editor for geo-clock-card. Surfaces every config option
// the user is likely to tweak through Home Assistant's Lovelace UI.
//
// Fields are native <select> / <input type="color"> or `ha-selector`,
// HA's public selector API. Don't use HA's internal form elements: HA
// removed `ha-textfield` and `ha-formfield`, which left this editor with
// blank fields and unlabeled switches. `ha-selector` is only registered
// AFTER HA's card-helper bundle loads, so the first render waits for
// `window.loadCardHelpers()`; without it, the tags mount as inert
// HTMLElements that render nothing.

import { LitElement, html, css, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type {
  ActionConfig,
  GeoClockCardConfig,
  HassLike,
  MarkerConfig,
  MainTimeSource,
} from './types.js';
import { timezonePopupPatch } from './config-utils.js';

@customElement('geo-clock-card-editor')
export class GeoClockCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HassLike;
  @state() private _config?: GeoClockCardConfig;
  /** Set once `loadCardHelpers()` resolves. We don't use the helper
   *  object's API directly — its mere import is what triggers HA to
   *  register `ha-selector` and friends. Render is gated on this
   *  becoming truthy so we never emit pickers before they upgrade. */
  @state() private _helpers?: unknown;

  setConfig(config: GeoClockCardConfig): void {
    this._config = config;
    void this.loadCardHelpers();
  }

  /**
   * Load HA's card-helper bundle. We never call methods on the
   * returned helpers object — its mere import is the side-effect we
   * need, because it transitively pulls in `<ha-selector>` and the
   * pickers it composes. Without this call those tags mount as
   * inert HTMLElements that never upgrade. The result is typed as
   * `unknown` to make the "we don't use it" intent explicit.
   *
   * Outside HA (dev preview, tests) `loadCardHelpers` doesn't exist;
   * we still set a sentinel so the render gate doesn't deadlock.
   */
  private async loadCardHelpers(): Promise<void> {
    if (this._helpers) return;
    try {
      const fn = (window as unknown as {
        loadCardHelpers?: () => Promise<unknown>;
      }).loadCardHelpers;
      if (typeof fn !== 'function') {
        this._helpers = {};
        return;
      }
      this._helpers = await fn();
    } catch (err) {
      console.warn('geo-clock-card editor: loadCardHelpers failed', err);
      this._helpers = {};
    }
  }


  static override styles = css`
    :host {
      display: block;
    }
    .section {
      padding: 12px 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .section + .section {
      border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    .section-title {
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--primary-text-color, #000);
      margin-bottom: 4px;
    }
    .help {
      font-size: 0.8rem;
      color: var(--secondary-text-color, #666);
      margin-top: -6px;
    }
    .color-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .color-row label {
      flex: 1;
      font-size: 0.95rem;
      color: var(--primary-text-color);
    }
    .color-row input[type='color'] {
      width: 56px;
      height: 32px;
      padding: 0;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2));
      border-radius: 4px;
      cursor: pointer;
      background: transparent;
    }
    /* Native select styled to match HA's input look. We use this for
       the center-mode dropdown because ha-select's selected event
       has been fragile across HA frontend versions. */
    .native-select {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .native-select label {
      font-size: 0.85rem;
      color: var(--secondary-text-color, #666);
    }
    .native-select select {
      width: 100%;
      padding: 12px 8px;
      font-size: 1rem;
      color: var(--primary-text-color, #000);
      background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2));
      border-radius: 4px;
      box-sizing: border-box;
    }
    /* Marker rows: each gets entity picker + label + color + remove. */
    .marker-row {
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      border-radius: 6px;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      position: relative;
    }
    .marker-row .row-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .marker-row .row-head .row-title {
      flex: 1;
      font-weight: 600;
      font-size: 0.9rem;
    }
    .marker-row button.remove {
      background: transparent;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2));
      color: var(--primary-text-color, #000);
      border-radius: 4px;
      padding: 4px 10px;
      cursor: pointer;
    }
    .add-marker {
      align-self: flex-start;
      padding: 6px 14px;
      border: 1px solid var(--primary-color, #03a9f4);
      background: transparent;
      color: var(--primary-color, #03a9f4);
      border-radius: 4px;
      cursor: pointer;
      font-size: 0.9rem;
    }
    .breaking-note {
      font-size: 0.8rem;
      color: var(--warning-color, #f4a700);
      margin-top: -4px;
    }
    ha-selector {
      display: block;
      width: 100%;
    }
  `;

  /** Emit a config-changed event with `field` set (or removed when
   *  the value is undefined / empty string / null). Bubbles + composed
   *  so HA's editor host catches it. HA pushes the new config back via
   *  setConfig(), which is what triggers the editor's re-render —
   *  we deliberately don't update _config locally to avoid double
   *  renders / racy state with HA's roundtrip. */
  private fire(field: keyof GeoClockCardConfig, value: unknown): void {
    this.firePatch({ [field]: value });
  }

  /** fire() for several fields in one config-changed: separate events
   *  would each start from the same stale _config and drop the others. */
  private firePatch(
    patch: Partial<Record<keyof GeoClockCardConfig, unknown>>,
  ): void {
    if (!this._config) return;
    const next: Record<string, unknown> = { ...this._config };
    for (const [field, value] of Object.entries(patch)) {
      if (value === undefined || value === '' || value === null) {
        delete next[field];
      } else {
        next[field] = value;
      }
    }
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Switch row. `required: false` on all these selectors: a required
   *  selector marks its label with "*", but every field here is optional. */
  private renderSwitch(
    field: keyof GeoClockCardConfig,
    label: string,
    checked: boolean,
    {
      onChange = (on: boolean) => this.fire(field, on),
      helper,
    }: { onChange?: (on: boolean) => void; helper?: string } = {},
  ): TemplateResult {
    // helper, not a .help div: HA draws it inside the switch row, under
    // the label; a div below the row reads as part of the next switch.
    return html`
      <ha-selector
        .hass=${this.hass}
        .selector=${{ boolean: {} }}
        .label=${label}
        .value=${checked}
        .helper=${helper}
        .required=${false}
        @value-changed=${(e: CustomEvent) => onChange(e.detail?.value === true)}
      ></ha-selector>
    `;
  }

  /** Number box. The default goes in the placeholder, not the value:
   *  selectors send value-changed on each keystroke, so a cleared field
   *  holding the default would refill itself while the user types. */
  private renderNumber(
    field: keyof GeoClockCardConfig,
    label: string,
    value: number | undefined,
    defaultValue: number | undefined,
    range: { min: number; max: number; step: number },
  ): TemplateResult {
    return html`
      <ha-selector
        .hass=${this.hass}
        .selector=${{ number: { ...range, mode: 'box' } }}
        .label=${label}
        .value=${value}
        .placeholder=${defaultValue}
        .required=${false}
        @value-changed=${(e: CustomEvent) => {
          // NaN would pass through the card's clamp() into CSS filter
          // values and break the map; treat it as "unset".
          const n = e.detail?.value;
          this.fire(field, typeof n === 'number' && Number.isFinite(n) ? n : undefined);
        }}
      ></ha-selector>
    `;
  }

  private renderText(
    label: string,
    value: string,
    onChange: (value: string) => void,
  ): TemplateResult {
    return html`
      <ha-selector
        .hass=${this.hass}
        .selector=${{ text: {} }}
        .label=${label}
        .value=${value}
        .required=${false}
        @value-changed=${(e: CustomEvent) =>
          onChange(String(e.detail?.value ?? ''))}
      ></ha-selector>
    `;
  }


  private hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    return m
      ? {
          r: parseInt(m[1], 16),
          g: parseInt(m[2], 16),
          b: parseInt(m[3], 16),
        }
      : null;
  }

  private applyAlpha(newHex: string, oldColor: string | undefined): string {
    if (!oldColor) return newHex;

    // 1. Check if oldColor is 8-digit hex (#RRGGBBAA)
    if (/^#[0-9a-f]{8}$/i.test(oldColor)) {
      const alpha = oldColor.slice(7, 9);
      return newHex + alpha;
    }

    // 2. Check if oldColor is 4-digit hex (#RGBA)
    if (/^#[0-9a-f]{4}$/i.test(oldColor)) {
      const alpha = oldColor.slice(4, 5);
      return newHex + alpha + alpha;
    }

    // 3. Check if oldColor is rgba(...) format with commas
    const rgbaCommaMatch = /^\s*rgba\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([0-9.]+)\s*\)\s*$/i.exec(oldColor);
    if (rgbaCommaMatch) {
      const alphaStr = rgbaCommaMatch[1];
      const rgb = this.hexToRgb(newHex);
      if (rgb) {
        return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alphaStr})`;
      }
    }

    // 4. Check if oldColor is modern space-separated rgba(...)
    const rgbaSpaceMatch = /^\s*rgba\s*\(\s*\d+\s+\d+\s+\d+\s*\/\s*([0-9.]+)\s*\)\s*$/i.exec(oldColor);
    if (rgbaSpaceMatch) {
      const alphaStr = rgbaSpaceMatch[1];
      const rgb = this.hexToRgb(newHex);
      if (rgb) {
        return `rgba(${rgb.r} ${rgb.g} ${rgb.b} / ${alphaStr})`;
      }
    }

    return newHex;
  }

  private colorField(field: keyof GeoClockCardConfig, defaultColor?: string) {
    return (e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      // Fall back to the option's resolved default when the config has
      // no value yet — otherwise the first touch of a picker discards
      // the default's alpha (tz lines: rgba(...,0.18) → opaque white).
      const oldColor =
        (this._config?.[field] as string | undefined) ?? defaultColor;
      const nextColor = this.applyAlpha(v, oldColor);
      this.fire(field, nextColor);
    };
  }

  /** Validate a BCP-47 tag before it lands in the config; an invalid
   *  tag is ignored (the card would discard it anyway, with only a
   *  console warning the user may never see). This also skips the
   *  partial tags typed on the way to a valid one, like "fr-". */
  private setLocale(raw: string): void {
    const v = raw.trim();
    if (!v) {
      this.fire('locale', undefined);
      return;
    }
    try {
      new Intl.DateTimeFormat(v);
    } catch {
      return;
    }
    this.fire('locale', v);
  }

  private patchMarkerColor(
    index: number,
    field: 'color' | 'dayColor' | 'nightColor',
    oldColor: string | undefined,
  ) {
    return (e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      this.patchMarker(index, { [field]: this.applyAlpha(v, oldColor) });
    };
  }

  private static readonly CENTER_MODES = [
    'sun',
    'home',
    'longitude',
    'entity',
  ] as const;

  private static readonly MAIN_TIME_SOURCES: MainTimeSource[] = [
    'home',
    'device',
    'entity',
  ];

  // No toggle: markers are zones, people and trackers.
  private static readonly TAP_ACTIONS = [
    'more-info',
    'navigate',
    'url',
    'perform-action',
    'assist',
    'none',
  ];

  /** HA's own action picker, as in HA's card editors. Its "Default"
   *  entry clears the action, and a marker with no action takes no
   *  taps. `entity` lets more-info show which entity it opens. */
  private renderAction(
    label: string,
    value: ActionConfig | undefined,
    entity: string | undefined,
    onChange: (value: ActionConfig | undefined) => void,
  ): TemplateResult {
    return html`
      <ha-selector
        .hass=${this.hass}
        .selector=${{
          ui_action: {
            actions: GeoClockCardEditor.TAP_ACTIONS,
            default_action: 'none',
          },
        }}
        .label=${label}
        .value=${value}
        .context=${entity ? { entity_id: entity } : undefined}
        .required=${false}
        @value-changed=${(e: CustomEvent) =>
          onChange((e.detail?.value as ActionConfig | undefined) ?? undefined)}
      ></ha-selector>
    `;
  }

  /** Replace the markers array on the config and emit a change. We
   *  build a fresh array each time so HA sees a new reference and
   *  re-saves. Empty arrays clear the field entirely (matches the
   *  fire() helper's "drop empty values" convention). */
  private updateMarkers(next: MarkerConfig[]): void {
    if (next.length === 0) {
      this.fire('markers', undefined);
    } else {
      this.fire('markers', next);
    }
  }

  private addMarker(): void {
    const list = [...(this._config?.markers ?? [])];
    list.push({ entity: '' });
    this.updateMarkers(list);
  }

  private removeMarker(index: number): void {
    const list = [...(this._config?.markers ?? [])];
    list.splice(index, 1);
    this.updateMarkers(list);
  }

  /** Render a domain-filtered entity selector. We use HA's
   *  high-level `ha-selector` instead of the lower-level
   *  `ha-entity-picker` because the selector wraps the picker plus
   *  validation hooks and is what HA's own card editors use; it also
   *  upgrades correctly once `loadCardHelpers()` has finished, which
   *  the bare `ha-entity-picker` did not in some HA frontend builds.
   *  Filter is by domain only — attribute filtering (lat+lon) is
   *  enforced at marker resolution time, so a stray entity without
   *  coordinates simply renders nothing. */
  private renderEntitySelector(args: {
    label: string;
    value: string;
    onChange: (value: string) => void;
  }) {
    return html`
      <ha-selector
        .hass=${this.hass}
        .selector=${{
          entity: {
            filter: [
              { domain: 'zone' },
              { domain: 'person' },
              { domain: 'device_tracker' },
            ],
          },
        }}
        .value=${args.value}
        .label=${args.label}
        @value-changed=${(e: CustomEvent) =>
          args.onChange((e.detail?.value as string) ?? '')}
      ></ha-selector>
    `;
  }

  private patchMarker(index: number, patch: Partial<MarkerConfig>): void {
    const list = [...(this._config?.markers ?? [])];
    if (!list[index]) return;
    const merged = { ...list[index], ...patch };
    // Drop empty optional fields so the saved YAML stays clean. Cast
    // via unknown because TypeScript won't let us delete a known
    // property from a typed object directly.
    const cleaned = merged as unknown as Record<string, unknown>;
    if (patch.label !== undefined && (patch.label ?? '') === '') {
      delete cleaned.label;
    }
    if (patch.color !== undefined && (patch.color ?? '') === '') {
      delete cleaned.color;
    }
    if ('tap_action' in patch && !patch.tap_action) {
      delete cleaned.tap_action;
    }
    list[index] = cleaned as unknown as MarkerConfig;
    this.updateMarkers(list);
  }

  override render(): TemplateResult {
    if (!this._config) return html``;
    // Wait for HA's helper bundle so ha-selector is registered before
    // we mount any. Without this gate the entity picker's tag lands
    // in the DOM as an inert HTMLElement and never upgrades.
    if (!this._helpers) return html``;
    const c = this._config;
    const center = c.center ?? 'sun';

    return html`
      <div class="section">
        <div class="section-title">Map centering</div>
        <div class="native-select">
          <label for="geo-center-mode">Center on</label>
          <select
            id="geo-center-mode"
            .value=${center}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              if (GeoClockCardEditor.CENTER_MODES.includes(v as 'sun')) {
                this.fire('center', v);
              }
            }}
          >
            <option value="sun" ?selected=${center === 'sun'}>
              Sun (subsolar point — drifts with daylight)
            </option>
            <option value="home" ?selected=${center === 'home'}>
              Home (Home Assistant location)
            </option>
            <option value="longitude" ?selected=${center === 'longitude'}>
              Specific longitude
            </option>
            <option value="entity" ?selected=${center === 'entity'}>
              Follow an entity
            </option>
          </select>
        </div>

        ${center === 'longitude'
          ? this.renderNumber(
              'centerLongitude',
              'Longitude (-180 to 180)',
              c.centerLongitude,
              undefined,
              { min: -180, max: 180, step: 0.1 },
            )
          : ''}
        ${center === 'entity'
          ? html`
              ${this.renderEntitySelector({
                label: 'Entity to follow',
                value: c.centerEntity ?? '',
                onChange: (v) => this.fire('centerEntity', v),
              })}
              <div class="help">
                Filtered to zone / person / device_tracker entities.
                Entities without numeric <code>longitude</code> /
                <code>latitude</code> attributes fall back to
                Greenwich (0°) at runtime — deliberately distinct
                from sun centering so a broken entity is visible.
              </div>
            `
          : ''}

        ${this.renderSwitch(
          'showHomeMarker',
          'Show home marker on map',
          c.showHomeMarker ?? false,
        )}
        ${c.showHomeMarker
          ? html`
              ${this.renderSwitch(
                'showHomeMarkerLabel',
                'Show home name and current time under the marker',
                c.showHomeMarkerLabel ?? false,
              )}
              ${this.renderAction(
                'Home marker tap action',
                c.home_tap_action,
                'zone.home',
                (v) => this.fire('home_tap_action', v),
              )}
            `
          : ''}
      </div>

      <div class="section">
        <div class="section-title">Main clock</div>
        <div class="native-select">
          <label for="geo-main-time-source">Time source</label>
          <select
            id="geo-main-time-source"
            .value=${c.mainTimeSource ?? 'home'}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              if (
                GeoClockCardEditor.MAIN_TIME_SOURCES.includes(v as MainTimeSource)
              ) {
                this.fire('mainTimeSource', v);
              }
            }}
          >
            <option
              value="home"
              ?selected=${(c.mainTimeSource ?? 'home') === 'home'}
            >
              Home (Home Assistant time zone) — default
            </option>
            <option value="device" ?selected=${c.mainTimeSource === 'device'}>
              Device (this browser's time zone)
            </option>
            <option value="entity" ?selected=${c.mainTimeSource === 'entity'}>
              Follow an entity
            </option>
          </select>
        </div>
        <div class="breaking-note">
          Default changed in v0.2.0 — pre-0.2.0 cards behaved like “Device”.
          Switch back if the wall-clock readout should keep matching the
          viewing device rather than your HA location.
        </div>
        ${c.mainTimeSource === 'entity'
          ? this.renderEntitySelector({
              label: 'Time-source entity',
              value: c.mainTimeEntity ?? '',
              onChange: (v) => this.fire('mainTimeEntity', v),
            })
          : ''}
      </div>

      <div class="section">
        <div class="section-title">Display</div>
        ${this.renderSwitch(
          'showClock',
          'Show clock readout (local time + date)',
          c.showClock ?? true,
        )}
        ${c.showClock ?? true
          ? html`
              <div class="color-row">
                <label for="clock-color">Clock text color</label>
                <input
                  id="clock-color"
                  type="color"
                  .value=${this.colorAsHex(c.clockColor, '#ffffff')}
                  @change=${this.colorField('clockColor')}
                />
              </div>
              ${this.renderSwitch(
                'clockBackdrop',
                'Dark panel behind the clock and date (readable on bright ice)',
                c.clockBackdrop ?? false,
              )}
            `
          : ''}
        ${this.renderSwitch('showUTC', 'Show UTC time', c.showUTC ?? true)}
        ${this.renderSwitch(
          'showTimezoneBand',
          'Show hour-of-day band',
          c.showTimezoneBand ?? true,
        )}
        ${this.renderSwitch(
          'showTimezoneBoundaries',
          'Show time-zone hover layer (IANA zones)',
          c.showTimezoneBoundaries ?? true,
        )}
        ${this.renderSwitch(
          'showTimezoneRegions',
          'Show 15° offset bands',
          c.showTimezoneRegions ?? c.showTimezoneBoundaries ?? true,
        )}
        ${this.renderSwitch(
          'showTimezonePopup',
          'Show hover popup (live time at the pointed-to zone)',
          c.showTimezonePopup ?? true,
          {
            onChange: (on) => this.firePatch(timezonePopupPatch(c, on)),
            helper:
              (c.showTimezonePopup ?? true) && !(c.showTimezoneBoundaries ?? true)
                ? 'Zone popups need the hover layer above. Marker popups work without it.'
                : undefined,
          },
        )}
        ${this.renderSwitch(
          'showSunMarker',
          'Show the Sun where it is overhead',
          c.showSunMarker ?? false,
        )}
        ${this.renderSwitch(
          'showMoonMarker',
          'Show the Moon where it is overhead, with its phase',
          c.showMoonMarker ?? false,
        )}
        <div class="native-select">
          <label for="geo-time-format">Time format</label>
          <select
            id="geo-time-format"
            .value=${String(c.timeFormat ?? 'auto')}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              // undefined drops the key: 'auto' is the default.
              this.fire('timeFormat', v === '12' || v === '24' ? v : undefined);
            }}
          >
            <option
              value="auto"
              ?selected=${String(c.timeFormat ?? 'auto') === 'auto'}
            >
              Auto — your profile's time format, else the locale
            </option>
            <option value="12" ?selected=${String(c.timeFormat) === '12'}>
              12-hour (AM/PM)
            </option>
            <option value="24" ?selected=${String(c.timeFormat) === '24'}>
              24-hour (hour band 0–23)
            </option>
          </select>
        </div>
        <div class="help">
          Auto uses the time format in your Home Assistant profile when it
          is set to 12 or 24 hours. Otherwise the locale below decides.
        </div>
        ${this.renderText('Locale (BCP-47, e.g. fr-FR)', c.locale ?? '', (v) =>
          this.setLocale(v),
        )}
        <div class="help">
          Governs clock, marker times, and popup zone names. Empty =
          follow the viewer's browser language. Invalid tags are ignored.
        </div>
      </div>

      <div class="section">
        <div class="section-title">Update rate</div>
        ${this.renderNumber(
          'updateInterval',
          'Clock tick (seconds, 1–600)',
          c.updateInterval,
          1,
          { min: 1, max: 600, step: 1 },
        )}
        <div class="help">
          The map itself auto-throttles separately — it only re-renders
          when the subsolar point has shifted enough to be visible at 4K.
        </div>
      </div>

      <ha-expansion-panel
        outlined
        header="Location markers"
        secondary="Pin extra entities on the map with their current local time"
      >
        <div class="section panel-body">
          <div class="native-select">
            <label for="geo-marker-label-mode">Label visibility</label>
            <select
              id="geo-marker-label-mode"
              .value=${c.markerLabelMode ?? 'auto'}
              @change=${(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                this.fire(
                  'markerLabelMode',
                  v === 'hover' || v === 'always' || v === 'compact'
                    ? v
                    : 'auto',
                );
              }}
            >
              <option
                value="auto"
                ?selected=${(c.markerLabelMode ?? 'auto') === 'auto'}
              >
                Auto — full labels, compact when the card is narrow
              </option>
              <option
                value="always"
                ?selected=${c.markerLabelMode === 'always'}
              >
                Always visible — name + time under each marker
              </option>
              <option
                value="compact"
                ?selected=${c.markerLabelMode === 'compact'}
              >
                Compact — small time only; tap for full info
              </option>
              <option value="hover" ?selected=${c.markerLabelMode === 'hover'}>
                Hover / tap only — popup like the time-zone overlay
              </option>
            </select>
          </div>
          ${this.renderSwitch(
            'markerShowDay',
            'Show weekday after the time (e.g. 12:22 PM Friday)',
            c.markerShowDay ?? true,
          )}
          <div class="color-row">
            <label for="marker-color">Default marker color</label>
            <input
              id="marker-color"
              type="color"
              .value=${this.colorAsHex(c.markerColor, '#3da9fc')}
              @change=${this.colorField('markerColor')}
            />
          </div>
          <!-- Day/night marker colors: setting either turns on
               day/night mode for ALL markers (each dot recolors as
               the terminator crosses it). Leave both blank for the
               single default-color behavior above. -->
          <div class="color-row">
            <label for="marker-day-color">Day color (optional)</label>
            <input
              id="marker-day-color"
              type="color"
              .value=${this.colorAsHex(c.markerDayColor, '#ff9933')}
              @change=${this.colorField('markerDayColor')}
            />
          </div>
          <div class="color-row">
            <label for="marker-night-color">Night color (optional)</label>
            <input
              id="marker-night-color"
              type="color"
              .value=${this.colorAsHex(c.markerNightColor, '#3da9fc')}
              @change=${this.colorField('markerNightColor')}
            />
          </div>

          ${(c.markers ?? []).map(
            (m, i) => html`
              <div class="marker-row">
                <div class="row-head">
                  <span class="row-title">Marker ${i + 1}</span>
                  <button
                    class="remove"
                    type="button"
                    @click=${() => this.removeMarker(i)}
                  >
                    Remove
                  </button>
                </div>
                ${this.renderEntitySelector({
                  label: 'Entity',
                  value: m.entity ?? '',
                  onChange: (v) => this.patchMarker(i, { entity: v }),
                })}
                ${this.renderText(
                  'Label (optional — defaults to entity friendly_name)',
                  m.label ?? '',
                  (v) => this.patchMarker(i, { label: v }),
                )}
                ${this.renderAction(
                  'Tap action',
                  m.tap_action,
                  m.entity || undefined,
                  (v) => this.patchMarker(i, { tap_action: v }),
                )}
                <div class="color-row">
                  <label for="marker-color-${i}">Marker color (optional)</label>
                  <input
                    id="marker-color-${i}"
                    type="color"
                    .value=${this.colorAsHex(
                      m.color,
                      this.colorAsHex(c.markerColor, '#3da9fc'),
                    )}
                    @change=${this.patchMarkerColor(i, 'color', m.color)}
                  />
                </div>
                <div class="color-row">
                  <label for="marker-day-${i}">Day color (optional)</label>
                  <input
                    id="marker-day-${i}"
                    type="color"
                    .value=${this.colorAsHex(
                      m.dayColor,
                      this.colorAsHex(c.markerDayColor, '#ff9933'),
                    )}
                    @change=${this.patchMarkerColor(i, 'dayColor', m.dayColor)}
                  />
                </div>
                <div class="color-row">
                  <label for="marker-night-${i}">Night color (optional)</label>
                  <input
                    id="marker-night-${i}"
                    type="color"
                    .value=${this.colorAsHex(
                      m.nightColor,
                      this.colorAsHex(c.markerNightColor, '#3da9fc'),
                    )}
                    @change=${this.patchMarkerColor(
                      i,
                      'nightColor',
                      m.nightColor,
                    )}
                  />
                </div>
              </div>
            `,
          )}
          <button
            class="add-marker"
            type="button"
            @click=${() => this.addMarker()}
          >
            + Add marker
          </button>
        </div>
      </ha-expansion-panel>

      <ha-expansion-panel
        outlined
        header="Advanced visual settings"
        secondary="Day brightness, night contrast, twilight glow, line color"
      >
        <div class="section panel-body">
          ${this.renderNumber(
            'dayBrightness',
            'Day brightness (0–5)',
            c.dayBrightness,
            1.15,
            { min: 0, max: 5, step: 0.05 },
          )}
          ${this.renderNumber(
            'nightContrast',
            'Night contrast (0–5)',
            c.nightContrast,
            1,
            { min: 0, max: 5, step: 0.05 },
          )}
          ${this.renderNumber(
            'twilightDegrees',
            'Twilight band (1–18 sun-elevation degrees)',
            c.twilightDegrees,
            8,
            { min: 1, max: 18, step: 1 },
          )}
          <div class="color-row">
            <label for="twilight-color">Twilight color</label>
            <input
              id="twilight-color"
              type="color"
              .value=${this.colorAsHex(c.twilightColor, '#463701')}
              @change=${this.colorField('twilightColor')}
            />
          </div>
          ${this.renderNumber(
            'twilightOpacity',
            'Twilight opacity (0–1)',
            c.twilightOpacity,
            0.26,
            { min: 0, max: 1, step: 0.02 },
          )}
          <div class="color-row">
            <label for="tz-line-color">Time-zone line color</label>
            <input
              id="tz-line-color"
              type="color"
              .value=${this.tzLineColorAsHex(c.timezoneLineColor)}
              @change=${this.colorField(
                'timezoneLineColor',
                'rgba(255, 255, 255, 0.18)',
              )}
            />
          </div>
          <div class="help">
            For finer alpha control of the line color, set <code>timezoneLineColor</code>
            directly in YAML using an <code>rgba(…)</code> value.
          </div>
        </div>
      </ha-expansion-panel>
    `;
  }

  /** Color picker emits a 6-digit hex; the default config value is
   *  an rgba() with alpha. If the user hasn't customised the line
   *  color we still want the picker to start somewhere sensible. */
  private tzLineColorAsHex(value: string | undefined): string {
    return this.colorAsHex(value, '#ffffff');
  }

  /** Coerce arbitrary CSS color strings to a 6-digit hex form for the
   *  native `<input type="color">`, falling back to `defaultHex` if
   *  the value is unset or in a form the picker can't display
   *  (rgba(), hsla(), named colors). */
  private colorAsHex(value: string | undefined, defaultHex: string): string {
    if (!value) return defaultHex;
    if (/^#[0-9a-f]{6,8}$/i.test(value)) return value.slice(0, 7);
    return defaultHex;
  }

}
