import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { NotificationsPageRoutingModule } from './notifications-page-routing.module';
import { NotificationsPage } from './notifications-page.page';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [CommonModule, IonicModule, NotificationsPageRoutingModule, AuthShellModule],
  declarations: [NotificationsPage],
})
export class NotificationsPageModule {}
