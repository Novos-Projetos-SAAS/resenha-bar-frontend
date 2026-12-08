import test from 'node:test';
import assert from 'node:assert/strict';
import { mascaraCpf, mascaraCnpj } from './documentos-fornecedor.mjs';

test('CPF progressivo, colado e limitado a onze dígitos', () => {
    assert.equal(mascaraCpf('1234'), '123.4');
    assert.equal(mascaraCpf('529982247251234'), '529.982.247-25');
    assert.equal(mascaraCpf('529.982.247-25'), '529.982.247-25');
    assert.equal(mascaraCpf(''), '');
});
test('CNPJ numérico e alfanumérico com DV numérico', () => {
    assert.equal(mascaraCnpj('00000000000191'), '00.000.000/0001-91');
    assert.equal(mascaraCnpj('12abc34501de35'), '12.ABC.345/01DE-35');
    assert.equal(mascaraCnpj('12.ABC.345/01DE-35'), '12.ABC.345/01DE-35');
    assert.equal(mascaraCnpj('12abc34501deXY35'), '12.ABC.345/01DE-35');
    assert.equal(mascaraCnpj('123'), '12.3');
    assert.equal(mascaraCnpj(''), '');
});
