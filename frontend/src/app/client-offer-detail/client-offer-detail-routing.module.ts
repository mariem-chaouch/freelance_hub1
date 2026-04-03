import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientOfferDetailPage } from './client-offer-detail.page';

const routes: Routes = [
  {
    path: '',
    component: ClientOfferDetailPage,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientOfferDetailPageRoutingModule {}
