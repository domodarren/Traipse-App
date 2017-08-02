(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('BrowseCtrl', function(
  $scope, $rootScope, $state, $timeout, $localStorage,
  $ionicModal, $ionicLoading, $ionicPlatform,
  TraipseData, MyData, idFilter, idsFilter, uiGmapGoogleMapApi, orderedLocationsFilter) {

  // map defaults
  $scope.map = { 
    center: { latitude: 38.156981, longitude: -79.056817 }, 
    zoom: 10,
    control: {}
  };

  // test locations
  // set whichTest to 'null' to disable fake location, or one of the object
  // keys to use that location
  $scope.testStartCoords = {
    staunton: { lat: 38.156981, lng: -79.056817 },
    suffolk: { lat: 36.731993, lng: -76.5818496 },
    abingdon: { lat: 36.7085557, lng: -82.0037734 },
    winchester: { lat: 39.185183, lng: -78.165199}
  };
  $scope.whichTest = 'winchester';

  $scope.mapOptions = { disableDefaultUI: true };
  $scope.typeOptions = {
    ignoreHidden: true,
    maxZoom: 20,
    imagePath: 'img/markers/m'
  };
  $scope.markerControlsTours = {};
  $scope.markerControlsLocations = {};

  $scope.startLocations = [];
  $scope.locations = [];
  $scope.tourStarts = [];
  $scope.activeTourIds = [];

  mixpanel.track("browse view opened");

  // always start on the map
  $scope.$storage.showMap = true;

  //needed for using underscore.js in the view logic
  $scope._ = _;

  $scope.tourDataReady = false;

  $scope.introModalUp = false;
  $scope.isLoading = false;

  // image loading status flags for modals
  $scope.locModalImgLoaded = false;
  $scope.tourModalImgLoaded = false;

  // var filterStartLocations = function(){
  //   angular.forEach($scope.tours, function(value, key) {
  //     if (value.start){
  //       if ($scope.tourStarts.indexOf(value.start) == -1){
  //         $scope.tourStarts.push(value.start);
  //       }
  //     }
  //   });
  //   $scope.startLocations = idsFilter($scope.locations, $scope.tourStarts);
  // };

  var getTourStartCoordinates = function(){
    angular.forEach($scope.tours, function(value, key) {
      if (value.start){
        var startLocation = idFilter($scope.locations, value.start);
        value.coords = startLocation.coords;
      }
    });
    $scope.tourDataReady = true;
  }

  var setAreasToDefaultTrue = function(){
    angular.forEach($scope.areas, function(value, key) {
      if($scope.$storage.displayFilters[value.id] === true || $scope.$storage.displayFilters[value.id] === false){
        // leave it alone, user set
      }
      else {
        $scope.$storage.displayFilters[value.id] = true;
      }
    });
  };

  var filterActiveTours = function(tours) {
    $scope.activeTourIds = [];
    var tours_out = [];
    for(var i = 0; i<tours.length; i++) {
      if(tours[i].active === true) {
        // keep it for output
        tours_out.push(tours[i]);
        $scope.activeTourIds.push(tours[i].id);
      }
    }

    return tours_out;
  };

  var sortByArea = function(array) {
    array.sort(function(e1,e2) {
        // sort undefineds to end
        if(typeof e1.area == "undefined" && typeof e2.area == "undefined") return 0;
        if(typeof e1.area == "undefined") return 1;
        if(typeof e2.area == "undefined") return -1;
        // normal numeric sorts
        if(e1.area < e2.area) return -1;
        if(e1.area > e2.area) return 1;
        return 0;
    });
    return array;
  };

  var sortByAlpha = function(array) {
    array.sort(function(e1,e2) {
        if(e1.name < e2.name) return -1;
        if(e1.name > e2.name) return 1;
        return 0;
    });
    return array;
  };

  var filterLocationsByActiveTours = function(locations) {
    var locations_out = [];
    for(var i = 0; i<locations.length; i++) {
      // this checks to see if any of the tours this location is part of 
      // are actually active
      if(_.intersection($scope.activeTourIds, locations[i].tours).length > 0) {
        locations_out.push(locations[i]);
      }
    }

    return locations_out;
  };

  var updateBrowseData = function(){
    $scope.tourDataReady = false;
    $scope.tours = sortByArea(filterActiveTours(TraipseData.all().tours));
    //$scope.locations = filterLocationsByActiveTours(TraipseData.all().locations);
    $scope.locations = sortByAlpha(TraipseData.all().locations);
    $scope.areas = sortByAlpha(TraipseData.all().areas);

    if ($scope.locations.length == 0) {
      $scope.showAlert('No Locations Nearby', 'Traipse is not currently available in any locations in your area, but we are expanding! Contact us to learn about bringing Traipse to your community.');
    }
    else {
      // filterStartLocations();
      getTourStartCoordinates();
      setAreasToDefaultTrue();
    }
    $rootScope.mapLoaded = true;
    //$scope.addGeoMarker();
  };

  $scope.toggleToursOnly = function(){
    if ($scope.$storage.displayFilters.toursOnly){
      $scope.$storage.displayFilters.allLocations = false;
    }
    else {
      $scope.$storage.displayFilters.allLocations = true;
    }
  };

  $scope.toggleAllLocations = function(){
    if ($scope.$storage.displayFilters.allLocations){
      $scope.$storage.displayFilters.toursOnly = false;
    }
    else {
      $scope.$storage.displayFilters.toursOnly = true;
    }
  };

  $scope.shouldShowInArea = function(area) {
    var value = ($scope.$storage.displayFilters[area]!==false);
    return value;
  };

  // --------------------------------------------------------------------------
  $scope.markerOptions = function(marker){
    var options = {};

    // only display if its area is selected (or if it has no area)
    if (marker.area){
      if (!$scope.$storage.displayFilters[marker.area]){
        options.visible = false;
      }
    }

    // check if has tours
    if (_.indexOf($scope.tourStarts, marker.id) > -1){

      options.icon = { url: 'img/tour-incomplete.png', scaledSize: new google.maps.Size(35, 54) };

      // check if tour has been completed
      angular.forEach(marker.tours, function(value, key) {
        var tour = idFilter($scope.tours, value);

        if ($scope.$storage.myData.challenges && tour.challenge && ($scope.$storage.myData.challenges.indexOf(tour.challenge) > -1)){
          options.icon = { url: 'img/tour-complete.png', scaledSize: new google.maps.Size(35, 54) };
        }
      });
    }

    // check locations
    else {
      // check if completed or not
      if ($scope.$storage.myData.challenges && marker.challenges && _.intersection($scope.$storage.myData.challenges, marker.challenges).length == marker.challenges.length){
        options.icon = { url: 'img/location-complete.png', scaledSize: new google.maps.Size(35, 54) };
      }
      else {
        options.icon = { url: 'img/location-incomplete.png', scaledSize: new google.maps.Size(35, 54) };
      }
    }

    return options;
  };
  // --------------------------------------------------------------------------
  $scope.tourMarkerOptions = function(marker){
    var options = {};

    // only display if its area is selected (or if it has no area)
    if (marker.area){
      if (!$scope.$storage.displayFilters[marker.area]){
        options.visible = false;
      }
    }

    options.icon = { url: 'img/tour-incomplete.png', scaledSize: new google.maps.Size(35, 54) };

    if ($scope.$storage.myData.challenges && marker.challenge && ($scope.$storage.myData.challenges.indexOf(marker.challenge) > -1)){
      options.icon = { url: 'img/tour-complete.png', scaledSize: new google.maps.Size(35, 54) };
    }

    return options;
  };
  // --------------------------------------------------------------------------

  $scope.filterChanged = function(){
    $scope.filterAreaChanged = true;
  }

  $scope.redrawMap = function(){
    if($scope.$storage.displayFilters.allLocations){
      $scope.markerControlsLocations.clean();

    }
    else if ($scope.$storage.displayFilters.toursOnly) {
      $scope.markerControlsTours.clean();
    }
    //$scope.addGeoMarker();
  };

  // --------------------------------------------------------------------------

  $scope.addGeoMarker = function() {
      function startGeoMarker() {
        var realMap = $scope.map.control.getGMap();
        $scope.myGeoMarker = null;
        $scope.myGeoMarker = new GeolocationMarker(realMap);
        $scope.myGeoMarker.setCircleOptions({
          visible:false
        });
      }

      // load the current-position geomarker library - needs to be done here because it'll break
      // if gmaps JS isn't loaded...
      if(typeof GeolocationMarker != 'function' && typeof GeolocationMarker != 'object') {
        var script = document.createElement('script');
        script.src = 'lib/geolocation-marker.js';
        script.type = 'text/javascript';
        script.onload = startGeoMarker;
        document.getElementsByTagName('head')[0].appendChild(script);
      } else {
        startGeoMarker();
      }
  };

  $scope.refreshMap = function(cb) {
    $ionicPlatform.ready(function(){
      if(typeof cordova == 'object' && cordova.platformId == 'android') {
        // explicitly check permissions first on Android
        //function doCheck() {
        console.log('doing android permissions checks...');
        var permissions = cordova.plugins.permissions;
        permissions.hasPermission(permissions.ACCESS_FINE_LOCATION, function(status) {
          if(status.hasPermission) {
            doRefresh();
          } else {
            permissions.requestPermission(permissions.ACCESS_FINE_LOCATION,
            function(status) {
              if(!status.hasPermission) {
                $ionicLoading.hide();
                $scope.isLoading = false;
                $scope.showAlert('GPS Error', 'We cannot show you nearby Traipses because Traipse doesn\'t have permission. Please refresh the map and allow the location permission.');
              } else {
                permissions.requestPermission(permissions.ACCESS_COARSE_LOCATION,
                function(status) {
                  if(!status.hasPermission) {
                    $ionicLoading.hide();
                    $scope.isLoading = false;
                    $scope.showAlert('GPS Error', 'We cannot show you nearby Traipses because Traipse doesn\'t have permission. Please refresh the map and allow the location permission.');
                  } else {
                    doRefresh();
                  }
                }, null);
              }
            }, null);
          }
        }, null);
        //}
      } else {
        doRefresh();
      }
    }); // end of ionic platform ready

    function doRefresh() {
      $scope.isLoading = true;
      if(!$scope.introModalUp) {
        $ionicLoading.show({
          template: 'Loading location data...',
        });
      }
  
      console.log('CALLED refresh map!');

      // set location-retrieval function based on test setting
      var fn;
      if($scope.whichTest != null) {
        fn = function(cb1,cb2) {
          $scope.fakeLocation(cb1,cb2);
        }
      } else {
        fn = function(cb1,cb2) {
          navigator.geolocation.getCurrentPosition(cb1,cb2);
        }
      }
      fn(
        function(position) {
          $scope.$storage.currentLat = position.coords.latitude;
          $scope.$storage.currentLng = position.coords.longitude;
 
          $scope.map.center.latitude = position.coords.latitude;
          $scope.map.center.longitude = position.coords.longitude;

          //$scope.addGeoMarker();

          mixpanel.track("map / coords refreshed", {lat: position.coords.latitude, long: position.coords.longitude});

          // hit server
          TraipseData.refresh(position.coords.latitude, position.coords.longitude).then(
            function(result) {
              $ionicLoading.hide();
              $scope.isLoading = false;
              console.log('--->in TraipseData.refresh CB!');
              // console.log('res', result);
              updateBrowseData();
            }, function(err) {
              console.log('err', err);
              $ionicLoading.hide();
              $scope.isLoading = false;
              $scope.showAlert('No new tours', 'Unable to load new tours, please try again later and check your connection');
              updateBrowseData();

          });
            
          if(typeof cb == 'function') {
            cb();
          }
        },
        function(e) {
          $ionicLoading.hide();
          $scope.isLoading = false;
          $scope.showAlert('GPS Error', 'We cannot show you nearby Traipses because your location feature is not working. Please kill and re-start the app. ' + "Error: " + e.message);

          updateBrowseData();
          $rootScope.mapLoaded = true;
        },
        {enableHighAccuracy: true, timeout: 10000} //geoloc options
      );
    }

  };

  // --------------------------------------------------------------------------

  $timeout(function(){
    if (!$rootScope.mapLoaded) {
      $scope.refreshMap(function() {
        // add map event callback functions
        $scope.map.control.getGMap().addListener('center_changed', function() {
          var map = $scope.map.control.getGMap();
          var pos = map.getCenter();
          $scope.$storage.currentLat = pos.lat();
          $scope.$storage.currentLng = pos.lng();
          //console.log("new map center: "+pos.toString());
        });
        $scope.map.control.getGMap().addListener('zoom_changed', function() {
          var map = $scope.map.control.getGMap();
          var zoom = map.getZoom();
          $scope.$storage.currentZoom = zoom;
          //console.log("new map zoom: "+zoom);
        });
      });
    } else {
      updateBrowseData();

      if ($scope.$storage.currentLat){
        $scope.map.center.latitude = $scope.$storage.currentLat;
        $scope.map.center.longitude = $scope.$storage.currentLng;
      }
    }

    $ionicPlatform.ready(function(){
      $timeout(function() {
        $scope.addGeoMarker();
      }, 100);
    });
  }, 1000);

  // --------------------------------------------------------------------------

  $scope.swapView = function(){
    if ($scope.$storage.showMap) {
      $scope.$storage.showMap = false;
      mixpanel.track("browse switched to list view");
    }
    else {
      $scope.$storage.showMap = true;
      mixpanel.track("browse switched to map view");
      $timeout(function() {
        $scope.map.control.refresh();
        console.log("called map refresh");
      }, 100);
    }
  };

  // --------------------------------------------------------------------------
  // tour information modal

  $ionicModal.fromTemplateUrl('templates/tab-browse-tour-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.tourModal = modal;
  });

  // sets the "tour modal image loaded" flag to true
  $scope.setTourModalImgLoaded = function() {
    $scope.tourModalImgLoaded = true;
  };

  $scope.openTourModal = function(tour) {
    $scope.tourModalImgLoaded = false;
    
    $scope.closeLocationModal();
    $scope.modalTour = tour;

    mixpanel.track("browse tour modal opened", {tour: tour});

    if (tour.locations) {
      $scope.modalLocations = orderedLocationsFilter(tour.locations, $localStorage);
      //console.log($scope.modalLocations);
    }

    $scope.tourModal.show();

    /*
    if ($scope.modalTour.imageCached){
      $timeout(function(){ // timeout to give modal time to render dom
        var targetId = '#image-tour-' + $scope.modalTour.id;
        var target = angular.element(document.querySelector(targetId));

        ImgCache.cacheFile(target.attr('src'), function () {
          ImgCache.useCachedFile(target, function () {
            console.log('now using local copy');
          }, function(){
            console.log('could not load from cache');
          })
        });
      },300);
    }
     */
  };
  
  $scope.closeTourModal = function() {
    $scope.tourModal.hide();
  };

  $scope.goToTour = function(modalTour) {
    $scope.locationModal.hide();
    $scope.tourModal.hide();
    mixpanel.track("browse view -> tour", {tour: modalTour});
    MyData.addTour(modalTour.id);
    $state.go('tour-detail', {tourId: modalTour.id});
  };

  $scope.goToAccountWithTour = function(modalTour) {
    $scope.locationModal.hide();
    $scope.tourModal.hide();
    $scope.$storage.redirectTour = modalTour.id;
    $state.go('tab.account');
  };

  $scope.onTourMarkerClick = function(tourIds) {
    //console.log(tourIds);

    if(tourIds.length > 1){
      // show tour select option
    }
    else {
      var markerTour = idFilter($scope.tours, tourIds[0]);
      mixpanel.track("tour marker selected", {tour: tourIds[0]});
      $scope.openTourModal(markerTour);
    }
  };

  // --------------------------------------------------------------------------
  // location info modal

  $ionicModal.fromTemplateUrl('templates/tab-browse-location-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.locationModal = modal;
  });

  // sets the "location modal image loaded" flag to true
  $scope.setLocModalImgLoaded = function() {
    $scope.locModalImgLoaded = true;
  };

  $scope.openLocationModal = function(location) {
    $scope.locModalImgLoaded = false;

    $scope.closeTourModal();
    $scope.modalLocation = location;

    $scope.availabilityText = TraipseData.locationAvailability(location.id);

    $scope.locationModal.show();

    mixpanel.track("browse location modal opened", {location: location});

    if (location.tours.length > 0) {
      $scope.modalTours = idsFilter($scope.tours, location.tours);
    }

    /*
    if ($scope.modalLocation.imageCached){
      $timeout(function(){ // timeout to give modal time to render dom
        var targetId = '#image-location-' + $scope.modalLocation.id;
        var target = angular.element(document.querySelector(targetId));

        ImgCache.cacheFile(target.attr('src'), function () {
          ImgCache.useCachedFile(target, function () {
            console.log('now using local copy');
          }, function(){
            console.log('could not load from cache');
          })
        });
      },300);
    }
     */
  };

  $scope.openMarker = function(instance, event, data){
    $scope.openLocationModal(data);
  };

  $scope.openTourMarker = function(instance, event, data){
    $scope.openTourModal(data);
  };

  $scope.closeLocationModal = function() {
    $scope.locationModal.hide();
  };

  $scope.goToLocation = function(modalLocation){
    $scope.locationModal.hide();
    $scope.tourModal.hide();
    mixpanel.track("browse view -> location", {location: modalLocation});
    $state.go('location', {locationId: modalLocation.id});
  };

  $scope.goToAccountWithLocation = function(modalLocation) {
    $scope.locationModal.hide();
    $scope.tourModal.hide();
    $scope.$storage.redirectLocation = modalLocation.id;
    $state.go('tab.account');
  };


  // --------------------------------------------------------------------------
  // check if first time on this view and show welcome

  $ionicModal.fromTemplateUrl('templates/tab-browse-intro-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.introModal = modal;

    if($scope.$storage.firstTimeBrowse){
      $scope.$storage.firstTimeBrowse = false;
      mixpanel.track("browse intro shown");
      $scope.introModal.show();
      $scope.introModalUp = true;
    }
  });

  $scope.closeIntro = function() {
    $scope.introModal.hide();
    $scope.introModalUp = false;
    if($scope.isLoading) {
      $ionicLoading.show({
        template: 'Loading location data...',
      });
    }
  };

  // --------------------------------------------------------------------------
  // map / list filter options modal

  $ionicModal.fromTemplateUrl('templates/tab-browse-filter-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.filterModal = modal;
  });

  $scope.openFilterModal = function() {
    $scope.filterModal.show();
  };

  $scope.closeFilterModal = function() {
    $scope.filterModal.hide();
  };

  // terms/privacy modals
  $ionicModal.fromTemplateUrl('templates/modal-terms.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.termsModal = modal;
  });

  $scope.openTermsModal = function() {
    $scope.termsModal.show();
    mixpanel.track("terms viewed");
  };
  $scope.closeTermsModal = function() {
    $scope.termsModal.hide();
  };

  $ionicModal.fromTemplateUrl('templates/modal-privacy.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.privacyModal = modal;
  });

  $scope.openPrivacyModal = function() {
    $scope.privacyModal.show();
    mixpanel.track("privacy policy viewed");
  };
  $scope.closePrivacyModal = function() {
    $scope.privacyModal.hide();
  };

  $scope.goFaq = function() {
    $state.go('faq');
  };
  // --------------------------------------------------------------------------

  //Cleanup the modals when we're done with them
  $scope.$on('$destroy', function() {
    $scope.tourModal.remove();
    $scope.introModal.remove();
    $scope.filterModal.remove();
    $scope.locationModal.remove();
  });

  // refresh map on view enter
  $scope.$on('$ionicView.enter', function(){
    if(typeof $scope.map.control.refresh == 'function') {
        $scope.map.control.refresh();
    }
  });

  $scope.fakeLocation = function(cb_success, cb_error) {
    var loc = $scope.testStartCoords[$scope.whichTest];
    var pos = {
      coords: {
        latitude: loc['lat'],
        longitude: loc['lng']
      }
    };
    cb_success(pos);
  };

});

}());

