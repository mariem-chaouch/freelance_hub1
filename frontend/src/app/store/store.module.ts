import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { StorePage } from './store.page';
import { StorePageRoutingModule } from './store-routing.module';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    StorePageRoutingModule,
    AuthShellModule,
  ],
  declarations: [StorePage]
})
export class StorePageModule {}
