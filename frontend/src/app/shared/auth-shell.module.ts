import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { AuthShellHeaderComponent } from './auth-shell-header/auth-shell-header.component';
import { AuthShellNavComponent } from './auth-shell-nav/auth-shell-nav.component';

@NgModule({
  declarations: [AuthShellHeaderComponent, AuthShellNavComponent],
  imports: [CommonModule, IonicModule],
  exports: [AuthShellHeaderComponent, AuthShellNavComponent],
})
export class AuthShellModule {}
