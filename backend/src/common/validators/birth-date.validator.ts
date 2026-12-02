import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function IsValidBirthDate(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidBirthDate',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return false;

          const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value.trim());
          if (!match) return false;

          const year = Number(match[1]);
          const month = Number(match[2]);
          const day = Number(match[3]);

          if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
            return false;
          }

          const parsed = new Date(Date.UTC(year, month - 1, day));
          const esFechaReal =
            parsed.getUTCFullYear() === year &&
            parsed.getUTCMonth() + 1 === month &&
            parsed.getUTCDate() === day;

          if (!esFechaReal) return false;

          const hoyArg = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Argentina/Buenos_Aires',
          }).format(new Date());

          const fechaNormalizada = `${match[1]}-${match[2]}-${match[3]}`;
          return fechaNormalizada <= hoyArg;
        },

        defaultMessage(_args: ValidationArguments): string {
          return 'La fecha de nacimiento debe ser una fecha real (YYYY-MM-DD) y no puede ser futura.';
        },
      },
    });
  };
}