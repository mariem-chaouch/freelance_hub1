import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomePage } from './home.page';
import { SectionPage } from './section.page';

const routes: Routes = [
  {
    path: '',
    component: HomePage,
  },
  {
    path: 'gigs',
    component: SectionPage,
    data: { pageKey: 'gigs' },
  },
  {
    path: 'products',
    component: SectionPage,
    data: { pageKey: 'products' },
  },
  {
    path: 'chat',
    component: SectionPage,
    data: { pageKey: 'chat' },
  },
  {
    path: 'profile',
    component: SectionPage,
    data: { pageKey: 'profile' },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class HomePageRoutingModule {}
