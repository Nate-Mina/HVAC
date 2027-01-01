import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import {
  MaxEfficiencyScenario,
  MaxEfficiencySystemRow,
  PreviewScenarioId,
  computeMaxEfficiencyScenario,
} from '../data/max-efficiency-preview.data';
import { AuthGateService } from '../services/auth-gate.service';
import { HvacCalculatorService } from '../services/hvac-calculator.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-auth-gate',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div
      class="min-h-screen flex flex-col justify-between bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 px-4 sm:px-6 py-6 transition-colors duration-200"
    >
      <!-- Top Bar -->
      <header class="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <span class="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Home HVAC Economics
          </span>
          <span class="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">
            · Protected Access
          </span>
        </div>

        <button
          type="button"
          (click)="hvac.toggleTheme()"
          [attr.aria-label]="hvac.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
          class="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <app-icon [name]="hvac.isDark() ? 'sun' : 'moon'" iconClass="w-4 h-4"></app-icon>
        </button>
      </header>

      <!-- Pre-Login Maximum Efficiency Showcase + Strict Password Card -->
      <main class="flex-1 flex items-center justify-center py-4 sm:py-6">
        <div class="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
          <!-- Left: Maximum Efficiency Savings vs. Other Leading Systems -->
          <section
            aria-label="Maximum efficiency savings preview"
            class="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <app-icon name="trending-up" iconClass="w-3.5 h-3.5"></app-icon>
                  <span>Maximum Efficiency &amp; Savings Benchmark</span>
                </div>

                <!-- Scenario Switcher: US Baseline vs. Peak Cold Climate -->
                <div
                  class="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
                  role="group"
                  aria-label="Preview climate benchmark"
                >
                  <button
                    type="button"
                    (click)="previewMode.set('baseline')"
                    [attr.aria-pressed]="previewMode() === 'baseline'"
                    [ngClass]="
                      previewMode() === 'baseline'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    "
                    class="px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    US Baseline
                  </button>
                  <button
                    type="button"
                    (click)="previewMode.set('peak_northeast')"
                    [attr.aria-pressed]="previewMode() === 'peak_northeast'"
                    [ngClass]="
                      previewMode() === 'peak_northeast'
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    "
                    class="px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Cold High-Rate Peak
                  </button>
                </div>
              </div>

              <h1 class="font-display text-xl sm:text-2xl font-bold tracking-tight leading-[1.18] text-slate-900 dark:text-white">
                Up to {{ activePreview().peakEfficiencyPct }}% Combined Efficiency — Saving
                <span class="text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {{ hvac.formatCurrency(activePreview().savingsVsHeatPump, 0) }}/yr
                </span>
                vs. Leading Heat Pumps
              </h1>

              <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                With full heat recapture active (engine coolant, corrugated exhaust, DHW tank,
                pool condenser, hydronic dryer, fridge loop &amp; Stage-2 roof solar), one gas input
                replaces multiple electric and fossil appliances.
              </p>
            </div>

            <!-- 3 Headline Efficiency & Savings Metrics -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div class="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-3.5">
                <div class="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  Max Combined Efficiency
                </div>
                <div class="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {{ activePreview().combinedEfficiencyPct }}%
                </div>
                <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                  Up to {{ activePreview().peakEfficiencyPct }}% peak solar · vs. 95% furnace
                </div>
              </div>

              <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5">
                <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Savings vs. Electric HP
                </div>
                <div class="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  -{{ hvac.formatCurrency(activePreview().savingsVsHeatPump, 0) }}<span class="text-xs font-medium text-slate-500">/yr</span>
                </div>
                <div class="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {{ activePreview().pctVsHeatPump }}% lower · {{ hvac.formatCurrency(activePreview().tenYearMaxSavingsVsHp, 0) }} / 10 yr
                </div>
              </div>

              <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5">
                <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Savings vs. 95% Furnace
                </div>
                <div class="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  -{{ hvac.formatCurrency(activePreview().savingsVsFurnace, 0) }}<span class="text-xs font-medium text-slate-500">/yr</span>
                </div>
                <div class="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {{ activePreview().pctVsFurnace }}% lower annual fuel spend
                </div>
              </div>
            </div>

            <!-- Leading Systems Cost & Savings Comparison -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-semibold text-slate-800 dark:text-slate-200">
                  Annual Energy Cost Comparison (Full Household Thermal Load)
                </span>
                <span class="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  lower is better
                </span>
              </div>

              <div class="space-y-2">
                <div
                  *ngFor="let row of activePreview().systems; trackBy: trackBySystem"
                  [ngClass]="
                    row.highlight
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                  "
                  class="rounded-xl border px-3.5 py-2.5 space-y-1.5"
                >
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span class="text-[13px] font-bold text-slate-900 dark:text-white">
                          {{ row.name }}
                        </span>
                        <span
                          class="font-mono text-[11px] font-semibold"
                          [ngClass]="row.highlight ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'"
                        >
                          {{ row.efficiencyLabel }}
                        </span>
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">
                        {{ row.sublabel }}
                      </div>
                    </div>

                    <div class="text-left sm:text-right shrink-0">
                      <div
                        class="font-mono text-sm sm:text-base font-bold tabular-nums leading-tight"
                        [ngClass]="row.highlight ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'"
                      >
                        {{ hvac.formatCurrency(row.annualFuelCost, 0) }}/yr
                      </div>
                      <div
                        class="font-mono text-[11px] tabular-nums"
                        [ngClass]="row.highlight ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'"
                      >
                        {{
                          row.highlight
                            ? 'Lowest total operating cost'
                            : '+' + hvac.formatCurrency(row.annualSavingsVsChp, 0) + '/yr more (' + row.savingsPctVsChp + '% CHP savings)'
                        }}
                      </div>
                    </div>
                  </div>

                  <div class="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      [ngClass]="barColorClass(row.id)"
                      [style.width.%]="row.barWidthPct"
                    ></div>
                  </div>
                </div>
              </div>

              <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5 tabular-nums">
                Basis: {{ activePreview().contextLine }}. Competing systems include equivalent
                separate domestic hot water, pool heater, dryer &amp; fridge loads.
              </p>
            </div>
          </section>

          <!-- Right: Password Gate Card -->
          <section
            aria-label="Password access"
            class="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-8"
          >
            <!-- Configured: Strict single-password unlock prompt -->
            <div *ngIf="auth.isConfigured(); else notConfigured" class="space-y-6">
              <div class="space-y-2">
                <div
                  class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center"
                >
                  <app-icon name="lock" iconClass="w-5 h-5"></app-icon>
                </div>
                <h2 class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white pt-1">
                  Enter Password to Open Full Site
                </h2>
                <p class="text-sm text-slate-500 dark:text-slate-400">
                  Unlock the interactive climate-zone simulator, 10-year payback charts, engine
                  sizing curve, product briefing, and Engineering Design BOM.
                </p>
              </div>

              <form (submit)="onUnlock($event)" class="space-y-4">
                <div class="space-y-1.5">
                  <label
                    for="gatePasswordInput"
                    class="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Access Password
                  </label>
                  <div class="relative">
                    <input
                      id="gatePasswordInput"
                      [type]="showPassword() ? 'text' : 'password'"
                      autocomplete="current-password"
                      [value]="passwordInput()"
                      (input)="onPasswordChange($event)"
                      placeholder="Enter password"
                      autofocus
                      class="w-full pl-3.5 pr-10 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      (click)="showPassword.set(!showPassword())"
                      [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                      class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" iconClass="w-4 h-4"></app-icon>
                    </button>
                  </div>
                </div>

                <p
                  *ngIf="auth.errorMessage() as err"
                  role="alert"
                  class="text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {{ err }}
                </p>

                <button
                  type="submit"
                  [disabled]="auth.isChecking() || !passwordInput()"
                  class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <app-icon name="unlock" iconClass="w-4 h-4"></app-icon>
                  <span>{{ auth.isChecking() ? 'Checking...' : 'Unlock Full Site' }}</span>
                </button>
              </form>
            </div>

            <!-- Secret not injected in this build: Fail closed with zero bypass -->
            <ng-template #notConfigured>
              <div class="space-y-4">
                <div
                  class="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 inline-flex items-center justify-center"
                >
                  <app-icon name="lock" iconClass="w-5 h-5"></app-icon>
                </div>
                <div class="space-y-1.5">
                  <h2 class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Password Required — Secret Missing
                  </h2>
                  <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    The full site only opens after verifying the password stored in the
                    <code class="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">VITE_ACCESS_PASSWORD_HASH</code>
                    secret.
                  </p>
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Configure <code class="font-mono">VITE_ACCESS_PASSWORD_HASH</code> in GitHub
                  repository Secrets or your deployment environment, then redeploy.
                </p>
              </div>
            </ng-template>
          </section>
        </div>
      </main>

      <footer class="text-center text-xs text-slate-400 dark:text-slate-500">
        Access protected via configured SHA-256 verification before unlocking the full dashboard.
      </footer>
    </div>
  `,
})
export class AuthGateComponent {
  readonly auth = inject(AuthGateService);
  readonly hvac = inject(HvacCalculatorService);

  readonly passwordInput = signal<string>('');
  readonly showPassword = signal<boolean>(false);
  readonly previewMode = signal<PreviewScenarioId>('baseline');

  private readonly scenarios: Record<PreviewScenarioId, MaxEfficiencyScenario> = {
    baseline: computeMaxEfficiencyScenario('baseline'),
    peak_northeast: computeMaxEfficiencyScenario('peak_northeast'),
  };

  readonly activePreview = computed<MaxEfficiencyScenario>(
    () => this.scenarios[this.previewMode()]
  );

  barColorClass(id: MaxEfficiencySystemRow['id']): string {
    switch (id) {
      case 'chp':
        return 'bg-emerald-600 dark:bg-emerald-500';
      case 'furnace':
        return 'bg-sky-600 dark:bg-sky-500';
      case 'heatpump':
        return 'bg-indigo-600 dark:bg-indigo-400';
      case 'baseboard':
        return 'bg-rose-600 dark:bg-rose-500';
    }
  }

  trackBySystem(_index: number, item: MaxEfficiencySystemRow): string {
    return item.id;
  }

  onPasswordChange(event: Event): void {
    this.passwordInput.set((event.target as HTMLInputElement).value);
    this.auth.clearError();
  }

  async onUnlock(event: Event): Promise<void> {
    event.preventDefault();
    const ok = await this.auth.unlock(this.passwordInput());
    if (ok) {
      this.passwordInput.set('');
    }
  }
}
