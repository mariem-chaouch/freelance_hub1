import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { ClientProfilePageRoutingModule } from './client-profile-routing.module';
import { ClientProfilePage } from './client-profile.page';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, ClientProfilePageRoutingModule, AuthShellModule],
  declarations: [ClientProfilePage],
})
export class ClientProfilePageModule {}
