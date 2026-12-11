const { doConflict, findConflicts } = require('../../src/services/conflictDetector');

describe('conflictDetector', () => {
  describe('doConflict()', () => {
    it('detects conflict when same subject has different numbers', () => {
      const a = 'The government confirmed emissions fell by 30% this year';
      const b = 'The government confirmed emissions fell by 70% this year';
      expect(doConflict(a, b)).toBe(true);
    });

    it('detects conflict when one claim negates the other', () => {
      const a = 'Officials confirmed the vaccine is safe and effective';
      const b = 'Officials denied the vaccine is safe and effective';
      expect(doConflict(a, b)).toBe(true);
    });

    it('returns false for unrelated claims', () => {
      const a = 'Football World Cup final kicks off tonight';
      const b = 'Stock market crashes after interest rate hike';
      expect(doConflict(a, b)).toBe(false);
    });

    it('returns false for identical claims', () => {
      const a = 'Scientists confirmed global temperatures rose by 1.5 degrees';
      expect(doConflict(a, a)).toBe(false);
    });
  });

  describe('findConflicts()', () => {
    it('returns IDs of conflicting existing claims', () => {
      const existing = [
        { _id: 'id1', text: 'The government confirmed emissions fell by 70% this year' },
        { _id: 'id2', text: 'Football scores were high this weekend' }
      ];
      const newText = 'The government confirmed emissions fell by 30% this year';
      const conflicts = findConflicts(newText, existing);

      expect(conflicts).toContain('id1');
      expect(conflicts).not.toContain('id2');
    });

    it('returns empty array when no conflicts exist', () => {
      const existing = [
        { _id: 'id1', text: 'Football World Cup final kicks off tonight' }
      ];
      const newText = 'Stock market crashes after interest rate hike announcement';
      expect(findConflicts(newText, existing)).toHaveLength(0);
    });

    it('returns empty array when existing claims list is empty', () => {
      expect(findConflicts('Any claim text here about something', [])).toHaveLength(0);
    });
  });
});
