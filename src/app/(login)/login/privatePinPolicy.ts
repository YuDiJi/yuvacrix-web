const EXACTLY_DISALLOWED = new Set([
  "000000",
  "111111",
  "222222",
  "333333",
  "444444",
  "555555",
  "666666",
  "777777",
  "888888",
  "999999",
  "123456",
  "654321",
  "123123",
  "121212",
  "112233",
  "159753",
  "147258",
  "258369",
  "456789",
  "987654",
  "101010",
  "696969",
]);

const NON_WRAPPING_SEQUENCES = new Set([
  "012345",
  "123456",
  "234567",
  "345678",
  "456789",
  "543210",
  "654321",
  "765432",
  "876543",
  "987654",
]);

export function isValidPrivatePin(pin: string, mobile: string): boolean {
  if (!/^[0-9]{6}$/.test(pin) || !/^[6-9][0-9]{9}$/.test(mobile)) {
    return false;
  }

  if (
    EXACTLY_DISALLOWED.has(pin) ||
    NON_WRAPPING_SEQUENCES.has(pin) ||
    /^(\d)\1{5}$/.test(pin) ||
    /^(\d)(\d)\1\2\1\2$/.test(pin) ||
    /^(\d)(\d)(\d)\1\2\3$/.test(pin)
  ) {
    return false;
  }

  return !mobile.endsWith(pin);
}
