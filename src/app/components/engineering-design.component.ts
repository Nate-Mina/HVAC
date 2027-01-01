import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import {
  BomLineItem,
  BomModuleDefinition,
  BomModuleId,
  BuildStep,
} from '../models/hvac.models';
import { HvacCalculatorService } from '../services/hvac-calculator.service';
import { IconComponent } from './icon.component';

type BomFilterMode = 'all' | 'selected';

@Component({
  selector: 'app-engineering-design',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="space-y-8 sm:space-y-10">
      <!-- Executive Cost & Build Summary Hero -->
      <section
        class="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 lg:p-10 text-white"
      >
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div class="lg:col-span-7 space-y-4">
            <div class="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-300">
              <span class="text-emerald-400">Engineering Design</span>
              <span aria-hidden="true" class="text-slate-600">·</span>
              <span>Bill of Materials</span>
              <span aria-hidden="true" class="text-slate-600">·</span>
              <span>
                {{ hvac.bomSummary().selectedOptionalCount }} of
                {{ hvac.bomSummary().totalOptionalCount }} optional systems selected
              </span>
            </div>

            <h1
              class="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-[1.15] text-white"
            >
              System Bill of Materials &amp; Step-by-Step Build Plan
            </h1>

            <p class="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
              Check or uncheck optional subsystems below to price the exact parts list, view every
              line item, and inspect the complete home assembly schematic from roof solar tubes to
              the mechanical room and appliances.
            </p>

            <div class="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                (click)="hvac.setActiveTab('calculator')"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Open in Cost Calculator</span>
                <app-icon name="arrow-right" iconClass="w-3.5 h-3.5"></app-icon>
              </button>
              <button
                type="button"
                (click)="hvac.copyActiveContent()"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <app-icon name="copy" iconClass="w-3.5 h-3.5"></app-icon>
                <span>Copy BOM &amp; Cost</span>
              </button>
            </div>
          </div>

          <!-- Total System Cost Readout -->
          <div
            class="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-700/80 pt-6 lg:pt-0 lg:pl-8 space-y-4"
          >
            <div class="flex items-start justify-between gap-4">
              <div>
                <div class="text-xs font-medium text-slate-400">
                  Total Estimated System Cost
                </div>
                <div class="mt-1 flex items-baseline gap-2">
                  <span
                    data-testid="bom-total-cost"
                    class="font-mono text-4xl sm:text-5xl font-bold tabular-nums text-emerald-400"
                  >
                    {{ hvac.formatCurrency(hvac.bomSummary().totalSystemCost, 0) }}
                  </span>
                </div>
                <div class="text-xs text-slate-400 mt-1">
                  {{
                    hvac.bomIncludeProInstall()
                      ? 'Hardware + est. 18% licensed install & permits'
                      : 'Parts & hardware only (DIY / self-install)'
                  }}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800">
              <div>
                <div class="text-[11px] text-slate-400">Core Base</div>
                <div class="font-mono text-sm sm:text-base font-bold tabular-nums text-white mt-0.5">
                  {{ hvac.formatCurrency(hvac.bomSummary().coreHardwareSubtotal, 0) }}
                </div>
              </div>
              <div>
                <div class="text-[11px] text-slate-400">Optional Add-Ons</div>
                <div class="font-mono text-sm sm:text-base font-bold tabular-nums text-amber-300 mt-0.5">
                  {{ hvac.formatCurrency(hvac.bomSummary().optionalHardwareSubtotal, 0) }}
                </div>
              </div>
              <div>
                <div class="text-[11px] text-slate-400">Install (18%)</div>
                <div class="font-mono text-sm sm:text-base font-bold tabular-nums text-sky-300 mt-0.5">
                  {{ hvac.formatCurrency(hvac.bomSummary().installAndPermits, 0) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Interactive Optional Components Selector (Checkboxes) -->
      <section aria-label="Optional system components" class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div class="space-y-1">
            <h2 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Select Optional Components
            </h2>
            <p class="text-sm text-slate-500 dark:text-slate-400">
              Check the optional subsystems to include in your bill of materials, overall cost,
              build schematic, and live calculator.
            </p>
          </div>

          <div
            class="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start sm:self-auto"
            role="group"
            aria-label="Installation cost mode"
          >
            <button
              type="button"
              (click)="setProInstall(false)"
              [attr.aria-pressed]="!hvac.bomIncludeProInstall()"
              [ngClass]="
                !hvac.bomIncludeProInstall()
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              "
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Parts Only
            </button>
            <button
              type="button"
              (click)="setProInstall(true)"
              [attr.aria-pressed]="hvac.bomIncludeProInstall()"
              [ngClass]="
                hvac.bomIncludeProInstall()
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              "
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Pro Turnkey (+18%)
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          <label
            *ngFor="let mod of optionalModules(); trackBy: trackByModuleId"
            [for]="'opt-check-' + mod.id"
            [ngClass]="
              isModuleSelected(mod.id)
                ? mod.activeBorderClass + ' bg-white dark:bg-slate-900'
                : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
            "
            class="rounded-xl border p-5 flex flex-col justify-between gap-4 cursor-pointer transition-colors"
          >
            <div class="space-y-2.5">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3">
                  <input
                    [id]="'opt-check-' + mod.id"
                    type="checkbox"
                    [checked]="isModuleSelected(mod.id)"
                    (change)="hvac.toggleBomModule(mod.id)"
                    class="mt-0.5 w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                  />
                  <div class="space-y-0.5">
                    <div class="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span class="font-mono font-semibold" [ngClass]="mod.accentClass">
                        {{ mod.code }}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{{ mod.tempTier }}</span>
                    </div>
                    <span class="block font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                      {{ mod.name }}
                    </span>
                  </div>
                </div>

                <span
                  class="font-mono text-sm font-bold tabular-nums whitespace-nowrap shrink-0"
                  [ngClass]="isModuleSelected(mod.id) ? mod.accentClass : 'text-slate-500 dark:text-slate-400'"
                >
                  {{ hvac.formatCurrency(getEffectiveModuleCost(mod.id), 0) }}
                </span>
              </div>

              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-7">
                {{ mod.description }}
              </p>
            </div>

            <div class="pl-7 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-medium">
              <span
                [ngClass]="
                  isModuleSelected(mod.id)
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                "
              >
                {{ isModuleSelected(mod.id) ? 'Included in build & cost' : 'Excluded from total' }}
              </span>
              <span class="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {{ getModuleItemCount(mod.id) }} parts
              </span>
            </div>
          </label>
        </div>
      </section>

      <!-- Full Line-Item Bill of Materials Table -->
      <section
        id="bom-table"
        aria-label="Bill of materials"
        class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div
          class="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div class="space-y-1">
            <h2 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Bill of Materials
            </h2>
            <p class="text-sm text-slate-500 dark:text-slate-400">
              Estimated component pricing for a {{ hvac.homeSqFt().toLocaleString() }} sq ft home
              ({{ hvac.inspectedEngine().displacementL.toFixed(2) }} L engine class ·
              {{ hvac.bomSummary().selectedLineItemCount }} active line items).
            </p>
          </div>

          <div
            class="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start sm:self-auto"
            role="group"
            aria-label="Filter bill of materials rows"
          >
            <button
              type="button"
              (click)="bomFilter.set('all')"
              [attr.aria-pressed]="bomFilter() === 'all'"
              [ngClass]="
                bomFilter() === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              "
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              All Modules
            </button>
            <button
              type="button"
              (click)="bomFilter.set('selected')"
              [attr.aria-pressed]="bomFilter() === 'selected'"
              [ngClass]="
                bomFilter() === 'selected'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              "
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Selected Only
            </button>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr
                class="bg-slate-50/90 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                <th class="py-3 px-6 whitespace-nowrap">Component / Part</th>
                <th class="py-3 px-5">Specification &amp; Notes</th>
                <th class="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                <th class="py-3 px-4 text-right whitespace-nowrap">Unit Price</th>
                <th class="py-3 px-6 text-right whitespace-nowrap">Line Total</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <ng-container *ngFor="let mod of visibleModules(); trackBy: trackByModuleId">
                <!-- Module Group Header Row -->
                <tr class="bg-slate-50 dark:bg-slate-800/70">
                  <td colspan="4" class="py-3 px-6">
                    <div class="flex flex-wrap items-center gap-2.5">
                      <input
                        *ngIf="mod.optional"
                        type="checkbox"
                        [checked]="isModuleSelected(mod.id)"
                        (change)="hvac.toggleBomModule(mod.id)"
                        [attr.aria-label]="'Toggle ' + mod.name"
                        class="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span
                        class="font-mono text-[11px] font-bold"
                        [ngClass]="mod.accentClass"
                      >
                        {{ mod.code }}
                      </span>
                      <span class="font-display font-bold text-slate-900 dark:text-white">
                        {{ mod.name }}
                      </span>
                      <span class="text-xs text-slate-500 dark:text-slate-400">
                        · {{ mod.optional ? (isModuleSelected(mod.id) ? 'Included' : 'Optional — unchecked') : 'Required base' }}
                      </span>
                    </div>
                  </td>
                  <td
                    class="py-3 px-6 text-right font-mono font-bold tabular-nums whitespace-nowrap"
                    [ngClass]="
                      isModuleSelected(mod.id)
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-400 dark:text-slate-500 line-through'
                    "
                  >
                    {{ hvac.formatCurrency(getEffectiveModuleCost(mod.id), 0) }}
                  </td>
                </tr>

                <!-- Module Line Items -->
                <tr
                  *ngFor="let item of getItemsForModule(mod.id); trackBy: trackByItemId"
                  [ngClass]="
                    isModuleSelected(mod.id)
                      ? 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      : 'opacity-45 bg-slate-50/30 dark:bg-slate-950/30'
                  "
                  class="transition-opacity"
                >
                  <td class="py-3.5 px-6 font-medium text-slate-900 dark:text-slate-100 min-w-[230px]">
                    {{ item.partName }}
                  </td>
                  <td class="py-3.5 px-5 text-xs text-slate-500 dark:text-slate-400 min-w-[260px]">
                    <div>{{ item.spec }}</div>
                    <div class="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {{ item.supplierNote }}
                    </div>
                  </td>
                  <td class="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {{ item.qty }} {{ item.unit }}
                  </td>
                  <td class="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {{ hvac.formatCurrency(item.unitPrice, 0) }}
                  </td>
                  <td class="py-3.5 px-6 text-right font-mono font-semibold text-sm tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {{ hvac.formatCurrency(item.qty * item.unitPrice, 0) }}
                  </td>
                </tr>
              </ng-container>
            </tbody>

            <!-- Totals Footer -->
            <tfoot class="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 text-sm">
              <tr>
                <td colspan="4" class="py-2.5 px-6 text-right text-slate-600 dark:text-slate-300">
                  Core Platform Hardware (adjusted for {{ hvac.inspectedEngine().displacementL.toFixed(2) }} L engine sizing)
                </td>
                <td class="py-2.5 px-6 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {{ hvac.formatCurrency(hvac.bomSummary().coreHardwareSubtotal, 0) }}
                </td>
              </tr>
              <tr>
                <td colspan="4" class="py-2.5 px-6 text-right text-slate-600 dark:text-slate-300">
                  Selected Optional Subsystems ({{ hvac.bomSummary().selectedOptionalCount }} checked)
                </td>
                <td class="py-2.5 px-6 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {{ hvac.formatCurrency(hvac.bomSummary().optionalHardwareSubtotal, 0) }}
                </td>
              </tr>
              <tr *ngIf="hvac.bomIncludeProInstall()">
                <td colspan="4" class="py-2.5 px-6 text-right text-slate-600 dark:text-slate-300">
                  Estimated Licensed Installation, Permits &amp; Commissioning (18%)
                </td>
                <td class="py-2.5 px-6 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {{ hvac.formatCurrency(hvac.bomSummary().installAndPermits, 0) }}
                </td>
              </tr>
              <tr class="border-t border-slate-300 dark:border-slate-700 bg-emerald-50/70 dark:bg-emerald-950/30">
                <td colspan="4" class="py-4 px-6 text-right font-display font-bold text-base text-slate-900 dark:text-white">
                  Overall Estimated System Cost
                </td>
                <td class="py-4 px-6 text-right font-mono font-bold text-lg tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  {{ hvac.formatCurrency(hvac.bomSummary().totalSystemCost, 0) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <!-- Step-by-Step Build Architecture Schematic -->
      <section
        id="build-schematic"
        aria-label="Step-by-step build schematic"
        class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div
          class="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div class="space-y-1">
            <div class="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Construction Schematic · Click Any Component or Step
            </div>
            <h2 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              How the Whole System Is Built, Step by Step
            </h2>
            <p class="text-sm text-slate-500 dark:text-slate-400">
              Full house cross-section showing every pipe loop, heat exchanger, electrical safety
              interlock, and optional appliance tie-in. Unchecked optional components appear dashed.
            </p>
          </div>

          <button
            type="button"
            (click)="showAllSteps.set(!showAllSteps())"
            [attr.aria-expanded]="showAllSteps()"
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <app-icon name="layers" iconClass="w-3.5 h-3.5"></app-icon>
            <span>{{ showAllSteps() ? 'Show Active Step Only' : 'Expand All 8 Steps' }}</span>
          </button>
        </div>

        <!-- Step Selector Bar -->
        <div
          class="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Build steps"
        >
          <button
            *ngFor="let step of hvac.buildSteps; trackBy: trackByStepNum"
            type="button"
            role="tab"
            (click)="selectStep(step.stepNumber)"
            [attr.aria-selected]="activeStepNumber() === step.stepNumber"
            [ngClass]="
              activeStepNumber() === step.stepNumber
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : isModuleSelected(step.moduleId)
                  ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/60'
                  : 'bg-slate-100/70 dark:bg-slate-900 text-slate-400 dark:text-slate-500 border border-dashed border-slate-300 dark:border-slate-700'
            "
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <span class="font-mono">0{{ step.stepNumber }}</span>
            <span>{{ shortStepLabel(step) }}</span>
          </button>
        </div>

        <!-- Interactive Full-House Architectural SVG Cross-Section -->
        <div class="p-4 sm:p-6 lg:p-8 bg-slate-50/70 dark:bg-slate-950/60 overflow-x-auto">
          <div class="min-w-[820px] max-w-5xl mx-auto">
            <svg
              viewBox="0 0 1000 540"
              class="schematic-svg w-full h-auto select-none"
              role="img"
              aria-label="Whole-home step-by-step construction schematic covering rooftop solar tubes, kitchen refrigerator, laundry dryer, mechanical room CHP engine, hot water integrator, and swimming pool"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <marker id="eng-arrow-yellow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#eab308" />
                </marker>
                <marker id="eng-arrow-orange" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f97316" />
                </marker>
                <marker id="eng-arrow-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
                </marker>
                <marker id="eng-arrow-indigo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                </marker>
                <marker id="eng-arrow-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0891b2" />
                </marker>
                <marker id="eng-arrow-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
                </marker>
                <marker id="eng-arrow-sky" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
                </marker>
                <marker id="eng-arrow-slate" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
                </marker>
              </defs>

              <!-- Backdrop & Ground Plane -->
              <rect x="0" y="0" width="1000" height="540" rx="14" class="svg-build-sky" />

              <!-- Roof Polygon -->
              <polygon points="150,152 465,30 780,152" class="svg-roof" stroke-width="2" />
              <text x="465" y="138" text-anchor="middle" font-size="10" font-weight="700" class="svg-text-muted" letter-spacing="0.1em">INSULATED ATTIC &amp; SOUTH-FACING ROOF</text>

              <!-- Main Floor Rooms -->
              <rect x="176" y="152" width="578" height="142" class="svg-build-room" stroke-width="2" />
              <line x1="465" y1="152" x2="465" y2="294" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3" />
              <text x="320" y="172" text-anchor="middle" font-size="10" font-weight="700" class="svg-text-muted" letter-spacing="0.08em">KITCHEN</text>
              <text x="610" y="172" text-anchor="middle" font-size="10" font-weight="700" class="svg-text-muted" letter-spacing="0.08em">LAUNDRY ROOM</text>

              <!-- Mechanical Basement -->
              <rect x="176" y="294" width="578" height="222" class="svg-build-room" stroke-width="2" />
              <text x="198" y="313" text-anchor="start" font-size="9.5" font-weight="700" class="svg-text-emerald" letter-spacing="0.08em">MECHANICAL / UTILITY ROOM</text>

              <!-- STEP 06: ROOFTOP SOLAR EVACUATED TUBES -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(6, 'solar')"
                (click)="selectStep(6)"
              >
                <g transform="translate(192, 128) rotate(-21.17)">
                  <rect
                    x="0"
                    y="-34"
                    width="188"
                    height="34"
                    rx="6"
                    class="svg-solar-bg"
                    stroke-width="2"
                    [attr.stroke-dasharray]="isModuleSelected('solar') ? null : '5 3'"
                  />
                  <line x1="14" y1="-25" x2="174" y2="-25" stroke="#eab308" stroke-width="2.8" stroke-linecap="round" />
                  <line x1="14" y1="-17" x2="174" y2="-17" stroke="#eab308" stroke-width="2.8" stroke-linecap="round" />
                  <line x1="14" y1="-9" x2="174" y2="-9" stroke="#eab308" stroke-width="2.8" stroke-linecap="round" />
                </g>
                <rect x="26" y="24" width="166" height="62" rx="8" class="svg-card" stroke="#eab308" stroke-width="1.6" />
                <text x="109" y="43" text-anchor="middle" font-size="9.5" font-weight="800" class="svg-text-yellow">06 · ROOF SOLAR TUBES</text>
                <text x="109" y="58" text-anchor="middle" font-size="9.2" class="svg-text-primary" font-weight="600">{{ hvac.solarBoost().tubeCount }} Evacuated Glass Tubes</text>
                <text x="109" y="72" text-anchor="middle" font-size="8.6" class="svg-text-muted">{{ hvac.formatCurrency(hvac.solarBoost().hardwareCost, 0) }} · Stage-2 Boost</text>

                <!-- Insulated Glycol Pipe down from roof to Stage-2 Plate HX -->
                <path
                  d="M 192 128 L 154 128 V 356 H 196"
                  fill="none"
                  stroke="#eab308"
                  stroke-width="3"
                  [class.animate-flow]="isModuleSelected('solar')"
                  [attr.stroke-dasharray]="isModuleSelected('solar') ? '8 4' : '4 4'"
                  marker-end="url(#eng-arrow-yellow)"
                />
                <text x="86" y="232" text-anchor="middle" font-size="8.5" font-weight="700" class="svg-text-yellow">Glycol Loop</text>
                <text x="86" y="244" text-anchor="middle" font-size="8" class="svg-text-muted">(85–140°F)</text>
              </g>

              <!-- Stage-1 Outdoor Evaporator Coil (part of Step 1) -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(1, 'core')"
                (click)="selectStep(1)"
              >
                <rect x="26" y="346" width="122" height="84" rx="10" class="svg-card" stroke="#0284c7" stroke-width="1.8" />
                <text x="87" y="368" text-anchor="middle" font-size="9.5" font-weight="800" class="svg-text-sky">STAGE 1 · OUTDOOR</text>
                <text x="87" y="383" text-anchor="middle" font-size="9.5" font-weight="700" class="svg-text-primary">Air Evap / Cond.</text>
                <path d="M 42 396 H 132 M 42 406 H 132 M 42 416 H 132" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" />
                <path d="M 148 394 H 196" stroke="#0284c7" stroke-width="3" class="animate-flow" marker-end="url(#eng-arrow-sky)" />
              </g>

              <!-- STEP 05: KITCHEN HYBRID REFRIGERATOR -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(5, 'refrigerator')"
                (click)="selectStep(5)"
              >
                <rect
                  x="212"
                  y="188"
                  width="216"
                  height="88"
                  rx="10"
                  class="svg-fridge-bg"
                  stroke-width="1.8"
                  [attr.stroke-dasharray]="isModuleSelected('refrigerator') ? null : '5 3'"
                />
                <text x="320" y="210" text-anchor="middle" font-size="9.8" font-weight="800" class="svg-text-indigo">05 · HYBRID REFRIGERATOR</text>
                <text x="320" y="227" text-anchor="middle" font-size="9.5" font-weight="600" class="svg-text-primary">Micro-Plate Condenser HX</text>
                <text x="320" y="242" text-anchor="middle" font-size="8.8" class="svg-text-muted">Reclaims kitchen heat → DHW preheat</text>
                <text x="320" y="259" text-anchor="middle" font-size="8.6" font-weight="700" class="svg-text-indigo">
                  {{ hvac.formatCurrency(hvac.moduleBaseCosts.refrigerator, 0) }} · {{ isModuleSelected('refrigerator') ? 'Active' : 'Optional' }}
                </text>
                <path
                  d="M 428 242 H 465 V 318 H 598 V 330"
                  fill="none"
                  stroke="#6366f1"
                  stroke-width="2.4"
                  [class.animate-flow-slow]="isModuleSelected('refrigerator')"
                  [attr.stroke-dasharray]="isModuleSelected('refrigerator') ? '6 4' : '4 4'"
                  marker-end="url(#eng-arrow-indigo)"
                />
              </g>

              <!-- STEP 04: LAUNDRY HYDRONIC CLOTHES DRYER -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(4, 'dryer')"
                (click)="selectStep(4)"
              >
                <rect
                  x="498"
                  y="188"
                  width="224"
                  height="88"
                  rx="10"
                  class="svg-dryer-bg"
                  stroke-width="1.8"
                  [attr.stroke-dasharray]="isModuleSelected('dryer') ? null : '5 3'"
                />
                <text x="610" y="210" text-anchor="middle" font-size="9.8" font-weight="800" class="svg-text-amber">04 · HYDRONIC CLOTHES DRYER</text>
                <text x="610" y="227" text-anchor="middle" font-size="9.5" font-weight="600" class="svg-text-primary">Sealed Air-to-Water Intake Coil</text>
                <text x="610" y="242" text-anchor="middle" font-size="8.8" class="svg-text-muted">145–155°F water · zero flue near lint</text>
                <text x="610" y="259" text-anchor="middle" font-size="8.6" font-weight="700" class="svg-text-amber">
                  {{ hvac.formatCurrency(hvac.moduleBaseCosts.dryer, 0) }} · {{ isModuleSelected('dryer') ? 'Active' : 'Optional' }}
                </text>
                <path
                  d="M 632 340 V 280"
                  fill="none"
                  stroke="#d97706"
                  stroke-width="2.8"
                  [class.animate-flow]="isModuleSelected('dryer')"
                  [attr.stroke-dasharray]="isModuleSelected('dryer') ? '8 4' : '4 4'"
                  marker-end="url(#eng-arrow-amber)"
                />
                <path
                  d="M 656 276 V 336"
                  fill="none"
                  stroke="#3b82f6"
                  stroke-width="2"
                  stroke-dasharray="4 3"
                />
              </g>

              <!-- STEP 01: CORE ENGINE + BELT-DRIVEN HEAT PUMP & BLOWER -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(1, 'core')"
                (click)="selectStep(1)"
              >
                <rect x="198" y="334" width="184" height="92" rx="10" fill="#1e293b" stroke="#10b981" stroke-width="2" />
                <text x="290" y="356" text-anchor="middle" font-size="9.5" font-weight="800" fill="#34d399">01 · CORE ENGINE + HP</text>
                <text x="290" y="373" text-anchor="middle" font-size="10.2" font-weight="700" fill="#ffffff">Gas Engine + Scroll Comp.</text>
                <text x="290" y="389" text-anchor="middle" font-size="8.8" fill="#cbd5e1">V-Belt: Compressor + Blower</text>
                <text x="290" y="405" text-anchor="middle" font-size="8.5" fill="#94a3b8">{{ hvac.inspectedEngine().displacementL.toFixed(2) }} L · Stage-2 Plate HX</text>
              </g>

              <!-- STEP 02: RADIATOR + CORRUGATED EXHAUST RECOVERY -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(2, 'core')"
                (click)="selectStep(2)"
              >
                <path d="M 382 364 H 404" stroke="#f97316" stroke-width="2.8" marker-end="url(#eng-arrow-orange)" />
                <path d="M 290 426 V 448 H 398" stroke="#ef4444" stroke-width="2.8" class="animate-flow" marker-end="url(#eng-arrow-red)" />
                <rect x="404" y="334" width="144" height="122" rx="10" class="svg-card" stroke="#ef4444" stroke-width="1.8" />
                <text x="476" y="355" text-anchor="middle" font-size="9.2" font-weight="800" class="svg-text-red">02 · HEAT RECOVERY</text>
                <text x="476" y="374" text-anchor="middle" font-size="9.2" font-weight="700" class="svg-text-primary">Coolant Radiator</text>
                <line x1="420" y1="386" x2="532" y2="386" stroke="#cbd5e1" stroke-width="1" />
                <text x="476" y="406" text-anchor="middle" font-size="9.2" font-weight="700" class="svg-text-primary">316L Corrugated</text>
                <text x="476" y="420" text-anchor="middle" font-size="9.2" font-weight="700" class="svg-text-primary">Exhaust Exchanger</text>
                <text x="476" y="438" text-anchor="middle" font-size="8.2" class="svg-text-muted">Cooled Flue (~95°F)</text>
                <path d="M 404 446 H 154" stroke="#64748b" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#eng-arrow-slate)" />
              </g>

              <!-- STEP 03: HOT WATER INTEGRATOR (DHW TANK) -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(3, 'dhw')"
                (click)="selectStep(3)"
              >
                <path
                  d="M 548 378 H 568"
                  stroke="#f97316"
                  stroke-width="2.8"
                  [class.animate-flow]="isModuleSelected('dhw')"
                  [attr.stroke-dasharray]="isModuleSelected('dhw') ? '6 4' : '4 4'"
                  marker-end="url(#eng-arrow-orange)"
                />
                <rect
                  x="570"
                  y="334"
                  width="156"
                  height="122"
                  rx="10"
                  class="svg-tank"
                  stroke-width="1.8"
                  [attr.stroke-dasharray]="isModuleSelected('dhw') ? null : '5 3'"
                />
                <text x="648" y="355" text-anchor="middle" font-size="9.2" font-weight="800" class="svg-text-orange">03 · DHW INTEGRATOR</text>
                <text x="648" y="375" text-anchor="middle" font-size="9.5" font-weight="700" class="svg-text-primary">Double-Wall HX</text>
                <text x="648" y="391" text-anchor="middle" font-size="9.2" font-weight="600" class="svg-text-secondary">65-Gal Buffer Tank</text>
                <text x="648" y="408" text-anchor="middle" font-size="8.4" class="svg-text-muted">3-Way Bypass @ 140°F</text>
                <text x="648" y="432" text-anchor="middle" font-size="8.6" font-weight="700" class="svg-text-orange">
                  {{ hvac.formatCurrency(hvac.moduleBaseCosts.dhw, 0) }} · {{ isModuleSelected('dhw') ? 'Active' : 'Optional' }}
                </text>
              </g>

              <!-- STEP 08: PLC CONTROLS & CO SAFETY -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(8, 'core')"
                (click)="selectStep(8)"
              >
                <rect x="198" y="466" width="528" height="36" rx="8" class="svg-card" stroke="#10b981" stroke-width="1.5" />
                <text x="462" y="489" text-anchor="middle" font-size="9.5" font-weight="700" class="svg-text-emerald">
                  08 · PLC CONTROLS, DUAL-SHUTOFF GAS VALVE, CO SAFETY INTERLOCKS &amp; COMMISSIONING
                </text>
              </g>

              <!-- STEP 07: BACKYARD SWIMMING POOL TITANIUM CONDENSER -->
              <g
                class="flow-group"
                [style.opacity]="getNodeOpacity(7, 'pool')"
                (click)="selectStep(7)"
              >
                <path
                  d="M 726 392 H 790"
                  fill="none"
                  stroke="#0891b2"
                  stroke-width="3"
                  [class.animate-flow]="isModuleSelected('pool')"
                  [attr.stroke-dasharray]="isModuleSelected('pool') ? '8 4' : '4 4'"
                  marker-end="url(#eng-arrow-cyan)"
                />
                <rect
                  x="794"
                  y="328"
                  width="180"
                  height="168"
                  rx="12"
                  class="svg-pool-basin"
                  stroke-width="1.8"
                  [attr.stroke-dasharray]="isModuleSelected('pool') ? null : '5 3'"
                />
                <text x="884" y="352" text-anchor="middle" font-size="9.5" font-weight="800" class="svg-text-cyan">07 · SWIMMING POOL</text>
                <text x="884" y="370" text-anchor="middle" font-size="10" font-weight="700" class="svg-text-primary">Titanium Coil HX</text>
                <path d="M 814 392 Q 832 384, 850 392 T 886 392 T 922 392 T 956 392" fill="none" stroke="#0891b2" stroke-width="2.4" stroke-linecap="round" />
                <path d="M 814 406 Q 832 398, 850 406 T 886 406 T 922 406 T 956 406" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" />
                <text x="884" y="432" text-anchor="middle" font-size="8.8" class="svg-text-secondary">78–84°F Heat Sink</text>
                <text x="884" y="446" text-anchor="middle" font-size="8.5" class="svg-text-muted">Pump Interlock + Bypass</text>
                <text x="884" y="472" text-anchor="middle" font-size="9" font-weight="700" class="svg-text-cyan">
                  {{ hvac.formatCurrency(hvac.moduleBaseCosts.pool, 0) }} · {{ isModuleSelected('pool') ? 'Active' : 'Optional' }}
                </text>
              </g>

              <!-- Compact Legend -->
              <g transform="translate(794, 24)">
                <rect x="0" y="0" width="180" height="122" rx="10" class="svg-card" stroke="#cbd5e1" stroke-width="1" />
                <text x="14" y="20" font-size="9.5" font-weight="800" class="svg-text-primary">PIPE &amp; LOOP KEY</text>
                <line x1="14" y1="36" x2="38" y2="36" stroke="#eab308" stroke-width="3" />
                <text x="46" y="39" font-size="8.8" class="svg-text-secondary">Solar Glycol (Roof)</text>
                <line x1="14" y1="53" x2="38" y2="53" stroke="#0284c7" stroke-width="3" />
                <text x="46" y="56" font-size="8.8" class="svg-text-secondary">Refrigerant / Stage 1</text>
                <line x1="14" y1="70" x2="38" y2="70" stroke="#f97316" stroke-width="3" />
                <text x="46" y="73" font-size="8.8" class="svg-text-secondary">Engine Coolant → DHW</text>
                <line x1="14" y1="87" x2="38" y2="87" stroke="#d97706" stroke-width="3" />
                <text x="46" y="90" font-size="8.8" class="svg-text-secondary">150°F Dryer PEX</text>
                <line x1="14" y1="104" x2="38" y2="104" stroke="#6366f1" stroke-width="3" />
                <text x="46" y="107" font-size="8.8" class="svg-text-secondary">Fridge Preheat Loop</text>
              </g>
            </svg>
          </div>
        </div>

        <!-- Step-by-Step Build Instructions Cards -->
        <div class="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
          <article
            *ngFor="let step of displayedSteps(); trackBy: trackByStepNum"
            class="p-6 sm:p-8 space-y-6 bg-white dark:bg-slate-900"
          >
            <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span class="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    Step 0{{ step.stepNumber }}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{{ step.durationEst }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ step.skillLevel }}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    class="font-medium"
                    [ngClass]="
                      isModuleSelected(step.moduleId)
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    "
                  >
                    {{
                      step.optional
                        ? (isModuleSelected(step.moduleId) ? 'Optional · Included' : 'Optional · Not Selected')
                        : 'Required Core'
                    }}
                  </span>
                </div>
                <h3 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  {{ step.title }}
                </h3>
                <p class="text-sm text-slate-500 dark:text-slate-400">
                  {{ step.subtitle }}
                </p>
              </div>

              <div class="flex items-center gap-3 shrink-0">
                <div class="text-right">
                  <div class="text-[11px] text-slate-400">Module Cost</div>
                  <div class="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {{ hvac.formatCurrency(getEffectiveModuleCost(step.moduleId), 0) }}
                  </div>
                </div>
                <button
                  *ngIf="step.optional"
                  type="button"
                  (click)="hvac.toggleBomModule(step.moduleId)"
                  [attr.aria-pressed]="isModuleSelected(step.moduleId)"
                  [ngClass]="
                    isModuleSelected(step.moduleId)
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                  "
                  class="px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer"
                >
                  {{ isModuleSelected(step.moduleId) ? 'Included' : 'Add to Build' }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <!-- Assembly Instructions -->
              <div class="lg:col-span-7 space-y-4">
                <div class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assembly Procedure
                </div>
                <ol class="space-y-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <li
                    *ngFor="let line of step.instructions; let idx = index"
                    class="flex items-start gap-3"
                  >
                    <span class="font-mono text-xs font-bold text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums shrink-0">
                      {{ idx + 1 }}.
                    </span>
                    <span>{{ line }}</span>
                  </li>
                </ol>

                <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <app-icon name="shield-check" iconClass="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"></app-icon>
                  <span>
                    <strong class="font-semibold text-slate-900 dark:text-white">Safety Check: </strong>
                    {{ step.safetyCheck }}
                  </span>
                </div>
              </div>

              <!-- Connections, Tools & Key Parts -->
              <div class="lg:col-span-5 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6">
                <div class="space-y-1">
                  <div class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    System Connection Path
                  </div>
                  <p class="text-xs font-mono text-slate-600 dark:text-slate-300 leading-relaxed">
                    {{ step.connections }}
                  </p>
                </div>

                <div class="space-y-1.5">
                  <div class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Required Tools
                  </div>
                  <p class="text-xs text-slate-600 dark:text-slate-400">
                    {{ step.tools.join(' · ') }}
                  </p>
                </div>

                <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Module Parts Breakdown
                  </div>
                  <ul class="space-y-1.5 text-xs">
                    <li
                      *ngFor="let p of getItemsForModule(step.moduleId); trackBy: trackByItemId"
                      class="flex items-start justify-between gap-3 text-slate-600 dark:text-slate-300"
                    >
                      <span>{{ p.partName }}</span>
                      <span class="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {{ hvac.formatCurrency(p.qty * p.unitPrice, 0) }}
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  `,
})
export class EngineeringDesignComponent {
  readonly hvac = inject(HvacCalculatorService);

  readonly bomFilter = signal<BomFilterMode>('all');
  readonly activeStepNumber = signal<number>(1);
  readonly showAllSteps = signal<boolean>(false);

  readonly optionalModules = computed<BomModuleDefinition[]>(() =>
    this.hvac.bomModules.filter((m) => m.optional)
  );

  readonly visibleModules = computed<BomModuleDefinition[]>(() => {
    if (this.bomFilter() === 'selected') {
      return this.hvac.bomModules.filter(
        (m) => !m.optional || this.hvac.bomSelectedModules()[m.id]
      );
    }
    return this.hvac.bomModules;
  });

  readonly displayedSteps = computed<BuildStep[]>(() => {
    if (this.showAllSteps()) return this.hvac.buildSteps;
    const active = this.hvac.buildSteps.find((s) => s.stepNumber === this.activeStepNumber());
    return active ? [active] : [this.hvac.buildSteps[0]];
  });

  isModuleSelected(id: BomModuleId): boolean {
    return id === 'core' || Boolean(this.hvac.bomSelectedModules()[id]);
  }

  setProInstall(val: boolean): void {
    if (this.hvac.bomIncludeProInstall() !== val) {
      this.hvac.toggleBomProInstall();
    }
  }

  getItemsForModule(id: BomModuleId): BomLineItem[] {
    return this.hvac.scaledBomLineItems().filter((item) => item.moduleId === id);
  }

  getModuleItemCount(id: BomModuleId): number {
    return this.hvac.scaledBomLineItems().filter((item) => item.moduleId === id).length;
  }

  getEffectiveModuleCost(id: BomModuleId): number {
    if (id === 'core') return this.hvac.bomSummary().coreHardwareSubtotal;
    if (id === 'solar') return this.hvac.solarBoost().hardwareCost;
    return this.hvac.moduleBaseCosts[id];
  }

  selectStep(stepNum: number): void {
    this.activeStepNumber.set(stepNum);
    this.showAllSteps.set(false);
  }

  getNodeOpacity(stepNum: number, moduleId: BomModuleId): number {
    if (this.showAllSteps()) return this.isModuleSelected(moduleId) ? 1 : 0.35;
    if (this.activeStepNumber() === stepNum) return 1;
    return this.isModuleSelected(moduleId) ? 0.48 : 0.22;
  }

  shortStepLabel(step: BuildStep): string {
    switch (step.stepNumber) {
      case 1: return 'Engine & HP';
      case 2: return 'Heat Recovery';
      case 3: return 'Hot Water';
      case 4: return 'Dryer';
      case 5: return 'Fridge';
      case 6: return 'Roof Solar';
      case 7: return 'Pool Dump';
      case 8: return 'Controls';
      default: return step.title;
    }
  }

  trackByModuleId(_index: number, item: BomModuleDefinition): string {
    return item.id;
  }

  trackByItemId(_index: number, item: BomLineItem): string {
    return item.id;
  }

  trackByStepNum(_index: number, item: BuildStep): number {
    return item.stepNumber;
  }
}
