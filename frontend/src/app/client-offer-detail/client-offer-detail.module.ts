import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ClientOfferDetailPageRoutingModule } from './client-offer-detail-routing.module';
import { ClientOfferDetailPage } from './client-offer-detail.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, ClientOfferDetailPageRoutingModule],
  declarations: [ClientOfferDetailPage],
})
export class ClientOfferDetailPageModule {}
