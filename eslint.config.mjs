// @ts-check
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Ignorar directorios generados y dependencias
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.kiro/**'],
  },

  // Configuración base recomendada de typescript-eslint (strict)
  ...tseslint.configs.recommended,

  // Opciones de proyecto TypeScript para reglas que requieren información de tipos

  // Ajustes finos para todo el monorepo
  {
    rules: {
      // Forzar el uso de `import type` para importaciones de solo tipos
      '@typescript-eslint/consistent-type-imports': 'off',
      // Permitir void en sentencias de expresión (útil con promesas en handlers)
      // Permitir _prefixed para parámetros ignorados intencionalmente
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
);
