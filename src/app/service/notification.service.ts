import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  error(message: string): void {
    this.show(message || 'Não foi possível concluir a operação.', 6000);
  }

  success(message: string): void {
    this.show(message, 3500);
  }

  private show(message: string, duration: number): void {
    this.snackBar.open(message, 'Fechar', { duration, verticalPosition: 'top' });
  }
}
