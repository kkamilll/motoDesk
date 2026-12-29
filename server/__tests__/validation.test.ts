import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanString,
  cleanNumber,
  isValidEmail,
  sanitizeCustomerInput,
  sanitizeVehicleInput,
  sanitizeLaborItems,
  sanitizePartItems,
  sanitizeOrderPatch,
  
} from '../validation.js';
import { ValidationError } from '../errors.js';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../auth.js';

describe('Validation & Auth unit tests', () => {
  it('cleanString trims and limits length', () => {
    assert.equal(cleanString('  hello world  ', 5), 'hello');
    assert.equal(cleanString(123), '');
  });

  it('cleanNumber clamps values and handles invalid inputs', () => {
    assert.equal(cleanNumber('42', 0, 100), 42);
    assert.equal(cleanNumber(-5, 0, 100), 0);
    assert.equal(cleanNumber(500, 0, 100), 100);
    assert.equal(cleanNumber('abc', 0, 100, 7), 7);
  });

  it('isValidEmail validates basic email format', () => {
    assert.equal(isValidEmail('admin@motodesk.pl'), true);
    assert.equal(isValidEmail('invalid-email'), false);
    assert.equal(isValidEmail(''), false);
  });

  it('sanitizeCustomerInput requires name and phone', () => {
    assert.throws(() => sanitizeCustomerInput({ name: 'Jan' }), );
    const c = sanitizeCustomerInput({ name: '  Jan Kowalski ', phone: ' 600 123 456 ', isCompany: true, nip: '1234567890' });
    assert.equal(c.name, 'Jan Kowalski');
    assert.equal(c.phone, '600 123 456');
    assert.equal(c.isCompany, true);
    assert.equal(c.nip, '1234567890');
  });

  it('sanitizeVehicleInput normalizes plate and VIN to uppercase', () => {
    const v = sanitizeVehicleInput({
      customerId: 'c1',
      make: 'Audi',
      model: 'A4',
      plateNumber: 'wi 12345',
      vin: 'wauzzz123',
      year: 2021
    });
    assert.equal(v.plateNumber, 'WI 12345');
    assert.equal(v.vin, 'WAUZZZ123');
    assert.equal(v.fuelType, 'Benzyna');
  });

  it('sanitizeLaborItems & sanitizePartItems compute rounded totals', () => {
    const labor = sanitizeLaborItems([{ description: 'Diagnostyka', hours: 1.5, ratePerHour: 180 }]);
    assert.equal(labor.length, 1);
    assert.equal(labor[0].total, 270);

    const parts = sanitizePartItems([{ name: 'Filtr oleju', quantity: 2, unitPrice: 49.99 }]);
    assert.equal(parts.length, 1);
    assert.equal(parts[0].total, 99.98);
  });

  it('sanitizeOrderPatch rejects invalid status', () => {
    assert.throws(() => sanitizeOrderPatch({ status: 'nieznany' }), );
    const patch = sanitizeOrderPatch({ status: 'w_trakcie', priority: 'pilny' });
    assert.equal(patch.status, 'w_trakcie');
    assert.equal(patch.priority, 'pilny');
  });

  it('hashPassword and verifyPassword work with scrypt', () => {
    const hash = hashPassword('BezpieczneHaslo123');
    assert.equal(verifyPassword('BezpieczneHaslo123', hash), true);
    assert.equal(verifyPassword('ZleHaslo123', hash), false);
    assert.equal(validatePasswordStrength('short'), 'Hasło musi mieć co najmniej 8 znaków.');
    assert.equal(validatePasswordStrength('onlyletters'), 'Hasło musi zawierać co najmniej jedną literę oraz jedną cyfrę.');
    assert.equal(validatePasswordStrength('ValidPass1'), null);
  });
});
