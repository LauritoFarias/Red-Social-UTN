import { Component, DestroyRef, PLATFORM_ID, OnInit, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../services/toast';
import { SPINNER_MIN_MS } from '../../services/loading';
import { Loading } from '../loading/loading';
import { getHttpErrorMessage } from '../../utils/http-error';

const noWhitespaceValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  if (typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0) {
    return { required: true };
  }
  return null;
};

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Loading],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  private platformId = inject(PLATFORM_ID);

  private readonly PRELOAD_IMAGES = [
    'assets/images/logo.png',
    'assets/images/postcard-1.jpg',
    'assets/images/postcard-2.jpg',
    'assets/images/postcard-3.jpg',
  ];

  private readonly DEMO_USER = {
    username: 'Reyes68',
    password: 'RitaReyes.68',
  };

  private readonly DEMO_ADMIN = {
    username: 'Lauro',
    password: 'Contraseñasegura.123',
  };

  loginForm = this.fb.group({
    username: ['', [Validators.required, noWhitespaceValidator]],
    password: ['', [Validators.required]],
  });

  isPageLoading = signal(true);
  showPassword = signal(false);
  isSubmitting = signal(false);
  errorMessage = signal('');

  constructor() {
    this.loginForm.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (this.errorMessage()) {
          this.errorMessage.set('');
        }
      });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.waitForInitialAssets();
    }
  }

  private waitForInitialAssets(): void {
    const startedAt = Date.now();

    const imagesReady = Promise.all(
      this.PRELOAD_IMAGES.map((src) => this.preloadImage(src)),
    );

    const fontsReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready.catch(() => undefined)
        : Promise.resolve();

    const safetyTimeout = new Promise<void>((resolve) => {
      const id = setTimeout(resolve, 4000);
      this.destroyRef.onDestroy(() => clearTimeout(id));
    });

    Promise.race([Promise.all([imagesReady, fontsReady]), safetyTimeout]).then(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, SPINNER_MIN_MS - elapsed);

      if (remaining === 0) {
        this.isPageLoading.set(false);
        return;
      }

      const hideId = setTimeout(() => {
        this.isPageLoading.set(false);
      }, remaining);
      this.destroyRef.onDestroy(() => clearTimeout(hideId));
    });
  }

  private preloadImage(src: string): Promise<void> {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = src;

      const finish = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => undefined).finally(resolve);
        } else {
          resolve();
        }
      };

      if (img.complete) {
        finish();
      } else {
        img.onload = finish;
        img.onerror = () => resolve();
      }
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  quickLogin(rol: 'usuario' | 'administrador'): void {
    const credenciales = rol === 'administrador' ? this.DEMO_ADMIN : this.DEMO_USER;

    this.loginForm.patchValue({
      username: credenciales.username,
      password: credenciales.password,
    });
    this.onSubmit();
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    const { username, password } = this.loginForm.getRawValue();

    this.authService
      .login({
        username: (username ?? '').trim(),
        password: password ?? '',
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toastService.show('Iniciaste sesión exitosamente', 'success');
          this.router.navigate(['/feed']);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(
            getHttpErrorMessage(err, 'No se pudo iniciar sesión. Intentá nuevamente.'),
          );
        },
      });
  }
}