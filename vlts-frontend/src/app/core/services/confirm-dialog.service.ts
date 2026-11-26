import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  async confirmDelete(itemLabel: string, detail = 'This action can only be undone by an administrator.'): Promise<boolean> {
    const result = await Swal.fire({
      title: `Delete ${itemLabel}?`,
      text: detail,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      focusCancel: true,
    });
    return result.isConfirmed;
  }

  async confirmAction(title: string, text: string, confirmText = 'Confirm'): Promise<boolean> {
    const result = await Swal.fire({
      title,
      text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      focusCancel: true,
    });
    return result.isConfirmed;
  }

  toastSuccess(title: string): void {
    void Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title,
      showConfirmButton: false,
      timer: 2200,
      timerProgressBar: true,
    });
  }
}
