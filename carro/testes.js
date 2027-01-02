// Rodar: node --test carro/testes.js
const test = require('node:test');
const assert = require('node:assert');
const C = require('./js/calculos.js');

const carro = { id: 'c', km: 1000, kmData: '2026-01-01' };
const ab = (km, litros, cheio, extra = {}) => ({ veiculo: 'c', tipo: 'abastecimento', data: '2026-02-01', km, litros, valor: litros * 6, cheio, ...extra });

test('consumo soma parciais entre tanques cheios', () => {
  const t = C.consumos([ab(1000, 40, true), ab(1200, 10, false), ab(1500, 30, true)], 'c');
  assert.equal(t.length, 1);
  assert.equal(t[0].kml, 500 / 40);
});

test('abastecimento esquecido reinicia a medida', () => {
  const t = C.consumos([ab(1000, 40, true), ab(2000, 40, true, { perdeuAnterior: true }), ab(2400, 40, true)], 'c');
  assert.deepEqual(t.map(x => x.kml), [10]);
});

test('soma de meses respeita o fim do mês', () => {
  assert.equal(C.somaMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(C.somaMeses('2026-03-15', -12), '2025-03-15');
});

test('situação do plano por km e por data', () => {
  const item = { id: 'oleo', km: 10000, meses: 12, baseKm: null, baseData: null };
  assert.equal(C.situacao(item, carro, [], '2026-06-01').status, 'sem-registro');
  const servico = { veiculo: 'c', tipo: 'manutencao', data: '2026-01-01', km: 1000, itens: ['oleo'] };
  const em = (km, hoje) => C.situacao(item, { ...carro, km }, [servico], hoje).status;
  assert.equal(em(2000, '2026-03-01'), 'em-dia');
  assert.equal(em(10500, '2026-03-01'), 'proximo');
  assert.equal(em(11001, '2026-03-01'), 'atrasado');
  assert.equal(em(2000, '2026-12-15'), 'proximo');
  assert.equal(em(2000, '2027-01-02'), 'atrasado');
});

test('estimativa anual precisa de 30 dias', () => {
  const g = [{ veiculo: 'c', tipo: 'despesa', data: '2026-01-01', valor: 100 }];
  assert.equal(C.estimativaAnual(g, 'c', '2026-01-10'), null);
  assert.equal(Math.round(C.estimativaAnual(g, 'c', '2026-04-11')), 365);
});

test('custo por km considera só o trecho entre abastecimentos', () => {
  const velho = { veiculo: 'c', tipo: 'manutencao', data: '2025-01-01', km: 100, valor: 999 };
  assert.equal(C.custoPorKm([velho, ab(1000, 40, true), ab(1480, 40, true)], 'c'), 0.5);
  assert.equal(C.custoPorKm([ab(1000, 40, true)], 'c'), null);
});
