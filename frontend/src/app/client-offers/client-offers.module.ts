import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ClientOffersPageRoutingModule } from './client-offers-routing.module';
import { ClientOffersPage } from './client-offers.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, ClientOffersPageRoutingModule],
  declarations: [ClientOffersPage],
})
export class ClientOffersPageModule {}
