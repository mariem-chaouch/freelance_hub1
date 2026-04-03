import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientOffersPage } from './client-offers.page';

const routes: Routes = [
  {
    path: '',
    component: ClientOffersPage,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientOffersPageRoutingModule {}
