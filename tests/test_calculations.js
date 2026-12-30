'use strict';

const assert = require('node:assert/strict');
const C = require('../assets/calculations.js');

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    `${actual} != ${expected}`,
  );
}

near(C.ohmsLaw('VR', 230, 100).I, 2.3);
near(C.resistorColors(['marron', 'negro', 'rojo', 'oro']).value, 1000);
near(C.smdResistorCode('472').value, 4700);
near(C.smdResistorCode('1001').value, 1000);
near(C.smdResistorCode('4R7').value, 4.7);
near(C.smdResistorCode('01C').value, 10000);
near(C.capacitorCode('104K').farads, 100e-9);
near(C.equivalent([1000, 1000], 'R', 'parallel'), 500);
near(C.equivalent([1e-6, 1e-6], 'C', 'series'), 0.5e-6);
near(C.voltageDivider(12, 27000, 10000, NaN).noLoad, 12 * 10000 / 37000);
near(C.rcTime(10000, 100e-6).tau, 1);
near(C.rectifiedBus(230, 0.9, 2, 50, 0, 0).noLoad, 230 * Math.SQRT2 - 1.8);
near(C.rectifiedBus(400, 0.9, 2, 50, 1, 1000e-6, 'three').noLoad, 400 * Math.SQRT2 - 1.8);
near(C.rectifiedBus(400, 0.9, 2, 50, 1, 1000e-6, 'three').rippleFrequency, 300);
near(C.ledArray(12, 2, 0.02, 3, 2).resistance, 300);
near(C.ledArray(12, 2, 0.02, 3, 2).totalCurrent, 0.04);
near(C.zenerResistor(12, 5.1, 0.02, 0.005).resistance, 276);
near(C.timer555Astable(10000, 100000, 10e-9).frequency, 1 / (Math.LN2 * 210000 * 10e-9));
near(C.timer555Bistable(12, 10000, 10000).setThreshold, 4);
near(C.ntcTemperatureFromResistance(10000, 10000, 3950), 25, 1e-8);
near(C.ntcResistanceFromTemperature(25, 10000, 3950), 10000, 1e-8);
assert.equal(C.windingBalance([1, 1, 1]).status, 'Equilibrado');
near(C.frequencyData(50, 2, 2).rpmFromPulses, 1500);
near(C.frequencyData(50, 2, 2).synchronousRpm, 1500);

assert.throws(() => C.equivalent([1000, Number.NaN], 'R', 'series'));
assert.throws(() => C.ohmsLaw('VR', 230, 0));
assert.throws(() => C.rcTime(0, 100e-6));
assert.throws(() => C.ntcTemperatureFromResistance(-1, 10000, 3950));
assert.throws(() => C.windingBalance([1, 1, 0]));
assert.throws(() => C.ledArray(5, 3, 0.02, 2, 1));
assert.throws(() => C.zenerResistor(5, 5.1, 0.01, 0.005));

console.log('Calculadoras: pruebas superadas.');

// Regression cases for decimal comma, list delimiters, and units.
function relative(actual, expected) {
  assert.ok(Math.abs(actual - expected) <= Math.max(1e-18, Math.abs(expected) * 1e-12),
    String(actual) + ' != ' + String(expected));
}
function list(input, unit, expected) {
  const values = C.parseEngineeringList(input, unit);
  assert.equal(values.length, expected.length, input);
  values.forEach((v, i) => relative(v, expected[i]));
  return values;
}
for (const input of ['4,7u\n2,2u', '4.7u\n2.2u', '4,7u; 2,2u', '4,7u;\n2,2u', '4,7u, 2,2u', '4,7u,2,2u', '4,7 µF\r\n2,2 μF']) {
  const values = list(input, 'F', [4.7e-6, 2.2e-6]);
  relative(C.equivalent(values, 'C', 'parallel'), 6.9e-6);
  assert.equal(C.formatEngineering(C.equivalent(values, 'C', 'parallel'), 'F'), '6,9 µF');
}
for (const input of ['10u, 22u', '10u,22u', '10u; 22u']) {
  relative(C.equivalent(list(input, 'F', [10e-6, 22e-6]), 'C', 'parallel'), 32e-6);
}
list('1k, 2.2k, 4.7k', 'Ω', [1000, 2200, 4700]);
list('10, 22', 'Ω', [10, 22]);
list('4,7\n2,2', 'Ω', [4.7, 2.2]);
list('1F; 1fF', 'F', [1, 1e-15]);
list('2.2 kΩ; 2.2kohm; 3 Mohm; 4 mΩ', 'Ω', [2200, 2200, 3e6, 0.004]);
list('0; 1u', 'F', [0, 1e-6]);
for (const input of ['10,22', '1,2,3', '4,7, 2,2', '', '1u,,2u', '10u;;22u', '10u, ', '4 7u', '2kW', '1FF', '10Ω']) {
  assert.throws(() => C.parseEngineeringList(input, 'F'), undefined, input);
}
for (const input of ['2.2kW', '1F', '10uF']) {
  assert.throws(() => C.parseEngineeringList(input, 'Ω'), undefined, input);
}

// Exercise the same tool route/controller code used in calculadoras.html.
// This deliberately small DOM fixture drives event handlers and result markup;
// it does not pretend to exercise native input rendering or deployed assets.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const controller = fs.readFileSync(path.join(__dirname, '../assets/calculators.js'), 'utf8');
function openTool(id) {
  const controls = new Map();
  function element(value = '') {
    return { value, options: [], style: {}, innerHTML: '', hidden: false,
      addEventListener() {}, querySelectorAll() { return []; } ,
      get selectedOptions() { return this.options.filter(option => option.value === this.value); }
    };
  }
  function control(id) {
    if (!controls.has(id)) controls.set(id, element());
    return controls.get(id);
  }
  function attribute(tag, name) {
    const m = tag.match(new RegExp('\\b' + name + '="([^"]*)"'));
    return m ? m[1] : '';
  }
  function mountForm(markup) {
    for (const match of markup.matchAll(/<input\b[^>]*>/g)) {
      if (attribute(match[0], 'id')) control(attribute(match[0], 'id')).value = attribute(match[0], 'value');
    }
    for (const match of markup.matchAll(/<select\b[^>]*>[\s\S]*?<\/select>/g)) {
      const tag = match[0].slice(0, match[0].indexOf('>') + 1);
      const id = attribute(tag, 'id');
      if (!id) continue;
      const el = control(id);
      el.options = [...match[0].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/g)]
        .map(m => ({ value: attribute(m[0], 'value') || m[1], text: m[1] }));
      el.value = el.options[0]?.value || '';
    }
    for (const match of markup.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/g)) {
      control(attribute(match[0], 'id')).value = match[1];
    }
  }
  const panels = new Map();
  function panelPart(selector) {
    if (!panels.has(selector)) panels.set(selector, element());
    return panels.get(selector);
  }
  const panel = { querySelector: panelPart };
  const host = control('calculatorHost');
  host.appendChild = () => {};
  host.querySelector = () => panel;
  const node = {
    querySelector(selector) {
      if (selector === '.calculator-body') return { set innerHTML(markup) { mountForm(markup); } };
      return element();
    }
  };
  control('calculatorTemplate').content = { cloneNode: () => node };
  const doc = { getElementById: control, addEventListener() {},
    body: { classList: { add() {} } },
    querySelectorAll: () => Array.from({ length: 5 }, () => element()) };
  vm.runInNewContext(controller, {
    document: doc,
    window: { STCalc: C, ST_I18N: { language: 'es', apply() {} }, scrollTo() {}, addEventListener() {} },
    location: { hash: '#/calculadoras/' + id }, localStorage: { getItem() { return null; } },
    navigator: {}, console,
  });
  return { set(name, value) { control(name).value = value; }, get: control,
    calculate() { panelPart('.calculate').onclick(); return panel.result.innerHTML; },
    example() { panelPart('.load-example').onclick(); }
  };
}
const eq = openTool('equivalent');
eq.set('eqType', 'C'); eq.set('eqConn', 'parallel');
for (const input of ['4,7u\n2,2u', '4.7u\n2.2u', '4,7u; 2,2u']) {
  eq.set('eqValues', input);
  const markup = eq.calculate();
  assert.match(markup, /6,9 µF/);
  assert.match(markup, /Cantidad de componentes<\/span><strong>2<\/strong>/);
}
eq.set('eqValues', '10u, 22u'); assert.match(eq.calculate(), /32 µF/);
eq.set('eqValues', '1,2,3'); assert.match(eq.calculate(), /Lista ambigua/);
eq.set('eqType', 'R'); eq.set('eqValues', '2.2kW'); assert.match(eq.calculate(), /No se pudo calcular/);
eq.set('eqValues', '1k, 1k'); assert.match(eq.calculate(), /500 Ω/);
const health = openTool('caphealth');
health.set('healthNom', '4,7'); health.set('healthTol', '5'); health.set('healthMeas', '');
assert.match(health.calculate(), /Completa todos los campos obligatorios/);
health.set('healthMeas', '0');
assert.match(health.calculate(), /Desviación elevada/);
assert.match(health.calculate(), /-100 %/);
for (const measure of ['4,7', '4.7']) {
  health.set('healthMeas', measure);
  assert.match(health.calculate(), /Correcto/);
}
health.set('healthTol', '0,5'); assert.match(health.calculate(), /Correcto/);
health.set('healthTol', ''); assert.match(health.calculate(), /Completa todos los campos obligatorios/);
const divider = openTool('divider');
assert.equal(divider.get('divLoad').value, '');
assert.match(divider.calculate(), /2,5 V/);
divider.set('divLoad', '100'); assert.doesNotMatch(divider.calculate(), /No se pudo calcular/);
divider.set('divLoad', '0'); assert.match(divider.calculate(), /La carga debe ser mayor que cero/);
divider.set('divLoad', '-1'); assert.match(divider.calculate(), /La carga debe ser mayor que cero/);
divider.set('divLoad', 'abc'); assert.match(divider.calculate(), /Introduce valores numéricos válidos/);
divider.set('divLoad', ''); divider.set('divVin', '');
assert.match(divider.calculate(), /Completa todos los campos obligatorios/);
const rc = openTool('rc');
rc.set('rcR', '4,7'); rc.set('rcC', '2,2');
const commaRC = rc.calculate();
rc.set('rcR', '4.7'); rc.set('rcC', '2.2');
assert.equal(rc.calculate(), commaRC);
const freq = openTool('frequency');
freq.set('polePairs', '0'); assert.match(freq.calculate(), /deben ser mayores que cero/);
freq.set('polePairs', '2'); freq.set('ppr', ''); assert.match(freq.calculate(), /Completa todos los campos obligatorios/);
freq.set('ppr', '2'); assert.doesNotMatch(freq.calculate(), /No se pudo calcular/);
// Smoke test every example available in the calculator catalog.
for (const id of ['ohm','colors','smdr','capcode','equivalent','divider','rc','led','zener','timer555','busdc','caphealth','ntc','windings','frequency']) {
  const app = openTool(id);
  app.example();
  assert.doesNotMatch(app.calculate(), /No se pudo calcular/, 'Example failed: ' + id);
}
console.log('Regresión de entrada decimal, unidades y rutas: pruebas superadas.');
