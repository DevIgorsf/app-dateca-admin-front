import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SidebarButtonService {
  private sidebarExpandedSubject = new BehaviorSubject<boolean>(!window.matchMedia('(max-width: 767px)').matches);
  sidebarExpanded$ = this.sidebarExpandedSubject.asObservable();

  constructor() {}

  toggleSidebar() {
    const currentState = this.sidebarExpandedSubject.getValue();
    this.sidebarExpandedSubject.next(!currentState);
  }
}
